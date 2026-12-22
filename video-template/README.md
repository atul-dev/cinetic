# Video template

One design, many short business videos. Give it words, colours and optional photos, and it makes a finished 1080p video with music, in vertical, square or wide. No AI is used to make a video, so it costs no Claude usage.

There are two ways to use it. Both share the design in `site/design.js`, so a change there changes both.

## 1. The website, for friends

Anyone with the link fills in a form and saves their video. It is made in their own browser.

- There is no prompt box, AI, login, password, key or server, so there is nothing that could reach your Claude or GitHub account. Visitors cannot change the website or this repository.
- Words and photos stay on the visitor's device. The page is only allowed to load its own files.
- Limits: 1 to 5 messages, a set length and word count for each line, and JPG, PNG or WebP pictures up to 25 MB.
- It needs an up-to-date Chrome, Edge or Safari.

**Turn it on once:** repository **Settings > Pages > Build and deployment > Source: GitHub Actions**. Then **Actions > Video website > Run workflow**. The link appears on the finished run. Later changes publish by themselves. To take the site down, use **Unpublish site** on the same settings page.

## 2. The list, for many videos at once

1. Edit [`list/videos.csv`](list/videos.csv) on GitHub or in Excel or Google Sheets (save as CSV). One row is one business.
2. Go to **Actions > Make videos from the list > Run workflow**. Tick *preview* first to get pictures of every video instead of the videos.
3. Open the finished run and download **videos**. It is kept for 30 days.

If a row has a mistake, nothing is made and the run says which row and what to fix.

| Column | What to write |
| --- | --- |
| `file` | A short, unique name, such as `sharma-sweets` |
| `shape` | `vertical`, `square`, `wide`, several with spaces between, or `all`. Empty means vertical |
| `brand` | Business name, up to 28 characters |
| `opening` | First line, up to 60 characters |
| `point_1` to `point_5` | Messages, up to 48 characters each. Three seconds are added for each one |
| `picture_1` to `picture_5` | `ripples`, `waves`, `growth`, `route`, `mosaic`, `sunrise`, `dots`, or the name of a photo in `list/pictures`. Empty picks one |
| `closing`, `contact` | Optional lines for the end, up to 60 characters |
| `color`, `accent` | Such as `#1F5C4D`. `accent` is optional |
| `look` | `light` or `dark` |
| `logo` | Optional file name in `list/pictures` |

Put `*stars*` around words to colour them. Lines can have up to 10 words. English, European and Hindi letters and ₹ € £ work; emoji do not.

**This repository is public.** Anyone can see the list and the pictures, and signed-in GitHub users can download the finished videos. Do not put private information or customers' details in it without permission.

## The music

Every video needs the credit line in [CREDITS.md](CREDITS.md). The website shows it with each video, and the download from the list includes it as a text file.

## On a computer

Needs Node 22, Python 3.10+ and FFmpeg.

```sh
npm ci
python3 -m pip install numpy scipy skia-python uharfbuzz opencv-python-headless
npm run sound                              # once: downloads the recordings and mixes the music
node make.mjs --preview                    # pictures only
node make.mjs --only sample-bakery         # chosen rows; without --only, every row
node build-site.mjs                        # the website, in _site/
node --test
```

Videos go to `out/`. Rows that have not changed are not made again.
