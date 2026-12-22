import type { Category, CreateCategoryRequest, UpdateCategoryRequest } from '@barakah/shared';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';

const FIELDS = { id: true, name: true, kind: true, archivedAt: true } as const;
/** Categories people add go after the starter ones. */
const CUSTOM_SORT_ORDER = 1000;

@Injectable()
export class CategoriesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(ledgerId: string): Promise<Category[]> {
    const rows = await this.prisma.category.findMany({
      where: { ledgerId },
      orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
      select: FIELDS,
    });
    return rows.map(toDto);
  }

  async create(ledgerId: string, input: CreateCategoryRequest): Promise<Category> {
    return toDto(
      await this.unique(() =>
        this.prisma.category.create({
          data: { ledgerId, name: input.name, kind: input.kind, sortOrder: CUSTOM_SORT_ORDER },
          select: FIELDS,
        }),
      ),
    );
  }

  async update(ledgerId: string, id: string, input: UpdateCategoryRequest): Promise<Category> {
    const found = await this.prisma.category.findFirst({
      where: { id, ledgerId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Category not found');
    return toDto(
      await this.unique(() =>
        this.prisma.category.update({
          where: { id },
          data: {
            name: input.name,
            archivedAt:
              input.archived === undefined ? undefined : input.archived ? new Date() : null,
          },
          select: FIELDS,
        }),
      ),
    );
  }

  private async unique<T>(op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (e) {
      if (isUniqueViolation(e))
        throw new ConflictException('A category with this name already exists');
      throw e;
    }
  }
}

function toDto(row: {
  id: string;
  name: string;
  kind: Category['kind'];
  archivedAt: Date | null;
}): Category {
  return { id: row.id, name: row.name, kind: row.kind, archived: row.archivedAt !== null };
}
