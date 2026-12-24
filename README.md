# Pooja, look up

A surprise from Abhishekh to Pooja, one month after they got engaged.

They got engaged on 24 November 2026, a full moon night and Dev Deepawali. One month later the moon is full again.

It opens on a heart-shaped moon, low over a lotus river, beating. She touches it, it rises and becomes the full moon behind their names, and the story scrolls from there:

1. what the two names mean
2. an engagement ring on an open book: move the moon behind it and its shadow turns into a heart
3. the month, as the moon saw it
4. a heart that has been counting its beats since the engagement, and runs faster under her thumb
5. their picture in a heart of roses (double-tap to like it)
6. a letter that unfolds
7. one question with two right answers
8. a sky of hearts, a button that sends her heart back on WhatsApp, and a last line that sends her outside to look at the real moon

Best on a phone, with the sound on.

## Put in their photo

Replace `photo.jpg` with the real picture, keeping the same file name. JPG or PNG both work.

The picture is cut to a heart, so faces need to be near the middle. If they are not, open `words.js` and change these two values:

```js
photo: { src: `photo.jpg`, alt: `Pooja and Abhishekh`, focus: [0.5, 0.5], zoom: 1 },
```

- `focus` is the point that sits in the middle of the heart. The first number goes from left (0) to right (1), the second from top (0) to bottom (1). Faces near the top of a tall photo: try `[0.5, 0.35]`.
- `zoom` goes closer. Try `1.2` or `1.4`.

## Change any words

Every word on the site is in `words.js`: the letter, the dates, the question, all of it. Edit the text between the `` ` `` marks and save.

Two small things live there too:

- `engagedAt` is the hour they got engaged. The heartbeat counter starts from it. It is set to noon.
- `reply.phone` is Abhishekh's WhatsApp number, for the button at the end. Country code first, digits only, like `919876543210`. If it stays empty, WhatsApp opens and she picks the chat herself.

## Use a song instead of the built-in music

The music is played live by the page, so there is no file to download. To use a recording instead, put the file next to `words.js` and write its name there, for example ``song: `song.mp3` ``.

## See it on your computer

Browsers block parts of the page when `index.html` is opened by double-clicking. Run this inside the folder and open the address it prints:

```
python3 -m http.server
```

## Put it online

There is nothing to build. Any host that serves plain files works.

**Netlify (free, and you choose the name in the link):** sign in at <https://app.netlify.com/start> with GitHub, pick this repository, name the project, and deploy. The site is then at `https://PROJECT-NAME.netlify.app`, and every later push updates it by itself. `netlify.toml` writes that address into the page, so WhatsApp can show the picture under the link. Keep the repository public while you deploy: on the free plan Netlify can hold back updates to a private one until the account owner approves them.

**GitHub Pages:** in this repository open Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save. The link starts with the name of the account that owns the repository, so to choose that name, move the repository to a free GitHub organization first. On a free account the repository has to be public. Then open `index.html` and write the full address in the `og:image` line, or WhatsApp may not show the picture.

The page asks search engines not to list it, but anyone who has the link can open it.

## Credits

- Moon: NASA's Scientific Visualization Studio, CGI Moon Kit (LROC), public domain
- 3D: [three.js](https://threejs.org), MIT licence
- Fonts: Rozha One, Gotu, La Belle Aurore and one letter from Marck Script, SIL Open Font License (see `fonts/OFL.txt`)
- Look: inspired by Pichwai paintings of lotus ponds under a full moon
- The ring scene: after a classic wedding photo, a ring on an open book with the light behind it
