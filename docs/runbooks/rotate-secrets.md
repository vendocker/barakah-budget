---
title: 'Rotate secrets'
---

# Rotate secrets

| Secret            | Where                                                      | How to rotate                                                                                                                |
| ----------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Deploy SSH key    | `*_SSH_KEY` secret + server `~deploy/.ssh/authorized_keys` | Create a new key pair, add the new public key on the server, update the secret, run a deploy, then remove the old public key |
| Postgres password | `POSTGRES_PASSWORD` in `*_ENV_FILE`                        | See below                                                                                                                    |
| Server host key   | `*_KNOWN_HOSTS`                                            | Only after reinstalling the server: re-run `ssh-keyscan`, verify the fingerprint, update the secret                          |
| `GITHUB_TOKEN`    | automatic                                                  | nothing to do                                                                                                                |

## Postgres password

The password is set when the database volume is first created; changing `.env` alone does not change it.

```bash
cd /opt/barakah
docker compose -f compose.selfhost.yml exec db psql -U barakah -d barakah -c "ALTER USER barakah PASSWORD '<new>'"
```

Then update `POSTGRES_PASSWORD` in the GitHub Environment's `*_ENV_FILE` and run a deploy (it rewrites `.env` and restarts the services).

## After a leak

Rotate first, then investigate: check `docker compose logs`, GitHub audit log and the server's `/var/log/auth.log`. Follow [SECURITY.md](../../SECURITY.md) for disclosure.
