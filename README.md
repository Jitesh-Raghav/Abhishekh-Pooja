# Pooja, look up

A surprise from Abhishekh to Pooja, one month after they got engaged.

They got engaged on 24 November 2026, a full moon night and Dev Deepawali. One month later the moon is full again. She lights a lamp, the moon rises behind their names, and the story scrolls from there: what the two names mean, the month as the moon saw it, their picture, a letter that unfolds, a river with thirty lamps and thirty promises, and a sky of lanterns that ends by sending her outside to look at the real moon.

Best on a phone, with the sound on.

## Put in their photo

Replace `photo.jpg` with the real picture, keeping the same file name. JPG or PNG both work.

The moon is round, so the picture is cropped to a circle. If the faces are not in the middle, open `words.js` and change these two values:

```js
photo: { src: `photo.jpg`, alt: `Pooja and Abhishekh`, focus: [0.5, 0.5], zoom: 1 },
```

- `focus` is the point that sits in the centre of the moon. The first number goes from left (0) to right (1), the second from top (0) to bottom (1). Faces near the top of a tall photo: try `[0.5, 0.35]`.
- `zoom` goes closer. Try `1.2` or `1.4`.

## Change any words

Every word on the site is in `words.js`: the letter, the thirty promises, the dates, all of it. Edit the text between the `` ` `` marks and save.

## Use a song instead of the built-in music

The music is played live by the page, so there is no file to download. To use a recording instead, put the file next to `words.js` and write its name there, for example ``song: `song.mp3` ``.

## See it on your computer

Browsers block parts of the page when `index.html` is opened by double-clicking. Run this inside the folder and open the address it prints:

```
python3 -m http.server
```

## Put it online

There is nothing to build. Any host that serves plain files works.

**GitHub Pages:** in this repository open Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save. After a minute or two the site is at `https://YOUR-USERNAME.github.io/Abhishekh-Pooja/`. On a free GitHub account this needs the repository to be public.

**Netlify or Vercel:** import this repository and deploy it with no build command. This also works while the repository is private.

After it is online, open `index.html` and change `og.jpg` in the `og:image` line to the full address, for example `https://YOUR-USERNAME.github.io/Abhishekh-Pooja/og.jpg`. WhatsApp needs the full address to show the picture under the link.

The page asks search engines not to list it, but anyone who has the link can open it.

## Credits

- Moon: NASA's Scientific Visualization Studio, CGI Moon Kit (LROC), public domain
- 3D: [three.js](https://threejs.org), MIT licence
- Fonts: Rozha One, Gotu, La Belle Aurore and one letter from Marck Script, SIL Open Font License (see `fonts/OFL.txt`)
- Look: inspired by Pichwai paintings of lotus ponds under a full moon
