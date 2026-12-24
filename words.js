/* ─────────────────────────────────────────────────────────────────────────────
   EVERYTHING YOU MIGHT WANT TO CHANGE IS IN THIS FILE.
   Edit the text between the ` marks, save, refresh. Nothing else to touch.
   ───────────────────────────────────────────────────────────────────────────── */

window.WORDS = {

  /* THEIR PHOTO
     Replace the file photo.jpg with the real picture (same name) and you are done.
     It is shown inside a heart, so keep the faces near the middle:
     focus = which point of the picture sits in the middle of the heart:
             first number  0 = far left … 1 = far right
             second number 0 = top      … 1 = bottom
     zoom  = 1 shows as much as fits, 1.3 goes closer. */
  photo: { src: `photo.jpg`, alt: `Abhishekh and Pooja dancing at their engagement`, focus: [0.5, 0.5], zoom: 1 },

  /* Optional: put a song file next to this one (say, song.mp3) and write its name
     here to play it instead of the built-in music. */
  song: ``,

  /* The day, and roughly the hour. The heartbeat counter starts from here. */
  engagedOn: `2026-11-24`,
  engagedAt: `12:00`,

  /* 1. The first screen */
  gate: {
    name: `Pooja,`,
    line: `I left my heart out here for you.`,
    hint: `Touch it`,
  },

  /* 2. The names on the moon */
  hero: {
    one: `Abhishekh`,
    two: `Pooja`,
    line: `We got engaged on a full moon. One month later, it is full again.`,
  },

  /* 3. What the two names mean */
  names: {
    one: { word: `अभिषेक`, title: `The pouring`, means: `Water, milk, honey, offered slowly and with love.` },
    two: { word: `पूजा`, title: `The prayer`, means: `The flowers, the bell, the light, all of it.` },
    then: `Inside every pooja, there is an abhishek.`,
    last: `Our names knew before we did.`,
  },

  /* 4. The ring, the moon, and what they make together */
  ring: {
    one: `So did your ring.`,
    two: `Bring the moon round behind it.`,
    hint: `Scroll, or slide it yourself`,
    three: `There it is.`,
    four: `That heart was in there all along. It only needed the right light.`,
    five: `So did mine.`,
  },

  /* 5. The month, as the moon saw it (night 0 is 24 November, night 30 is 24 December) */
  month: [
    { night: 0,  text: `We said yes, and the moon came up full. It was Dev Deepawali, so even the gods had come down to see.` },
    { night: 7,  text: `A week later, half of it was gone. I already had my other half.` },
    { night: 15, text: `Then came a night with no moon at all. You would never have guessed it from my face.` },
    { night: 23, text: `After that it grew back, a little more each night. I know the feeling.` },
    { night: 30, text: `And here it is, full again. It has not come this close to us in almost nine years.` },
  ],

  /* 6. The heart that keeps count (it really counts, at 72 beats a minute, from the day above) */
  heart: {
    before: `My heart has been counting too.`,
    label: `beats since we said yes`,
    hint: `Put your thumb on it`,
    holding: `See? It does that around you.`,
    after: `Every single one of them, yours.`,
  },

  /* 7. Under the photo */
  photoLine: {
    hindi: `चाँद भी पूरा, हम भी पूरे।`,
    english: `The moon is whole. So are we.`,
    hint: `Double-tap it. You want to.`,
    liked: `Liked by Abhishekh and the moon`,
  },

  /* 8. The letter */
  letter: {
    to: `Pooja,`,
    body: [
      `One month. Thirty mornings of waking up engaged to you, and I still grin like an idiot every time I remember.`,
      `Flowers last a week, so I wanted to give you something that stays. This little world is yours now: the river, the ring, the moon from the day we got engaged. My heart you already had.`,
      `Thank you for choosing me. Thank you for being so easy to love. I know there will be long days, and silly fights, and a guest list that makes us both want to run away. I want all of it, as long as it’s with you.`,
      `One full moon down. A lifetime of them to go.`,
    ],
    from: `Yours,`,
    sign: `Abhishekh`,
  },

  /* 9. The question. Both answers are the right one. */
  ask: {
    before: `One month ago, we both said yes.`,
    question: `Say it with me again?`,
    yes: `Yes`,
    yesToo: `Obviously yes`,
    said: `Still my favourite word.`,
  },

  /* 10. The end */
  finale: {
    big: `Happy one month, Pooja.`,
    lookUp: `Now put this down, go outside, and look up.`,
    tonight: `The real one is waiting for you.`,             // shown on a full-moon night
    otherwise: `The next full moon is on {date}. Meet me under it.`, // shown on every other day
    sign: `Abhishekh`,
    again: `Watch it again`,
  },

  /* The button at the end opens WhatsApp with this message ready to send.
     phone: country code and number, digits only, like 919876543210.
     Leave it empty and she picks the chat herself. */
  reply: {
    button: `Send me your heart`,
    phone: ``,
    message: `I looked up. My heart is yours too ❤️`,
  },
};
