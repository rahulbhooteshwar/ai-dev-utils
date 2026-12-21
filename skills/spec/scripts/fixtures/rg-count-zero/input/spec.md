# Image ships no migrator secrets

Status: Draft

The app image must not carry the migrator's secret names. This checks the built image before release.

## Requirements

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | THE app image SHALL NOT contain the migrator secret names in `.env`. | Q1 | `docker run --rm <app-image> cat .env \| rg -c 'migrator_secret\|example_secret'` prints `0` |
| R-2 | THE build output SHALL leave zero leftover temp files. | Q1 | 1. `rg -c 'secret_name' src` prints nothing and exits 1<br>2. `wc -l < out.txt` prints 0 |

## Non-goals

- Scanning other images, because only the app image ships to customers.

## Approach

The check runs the built image, so it sees the files that ship in the image.

## Tasks

#### 1 Check the built image for migrator secret names
- Implements: R-1
- Changes:
  - `scripts/check-image.sh`: runs the check against the built image
- Done when: `docker run --rm <app-image> cat .env | rg -c 'migrator_secret|example_secret'` prints `0`
- Evidence: `evidence/1.txt`
- Status: Pending

#### 2 Check the image from a second build
- Implements: R-1, R-2
- Changes:
  - `scripts/check-image.sh`: repeats the check on a second build
- Done when:
  1. `docker run --rm <app-image> cat .env | rg -c 'migrator_secret|example_secret'` prints `0`
  2. `docker run --rm <app-image> cat .env | rg -c 'example_secret'` prints nothing and exits 1
- Evidence: `evidence/2.txt`
- Status: Pending
