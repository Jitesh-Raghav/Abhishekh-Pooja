/* ─────────────────────────────────────────────────────────────────────────────
   EVERYTHING YOU MIGHT WANT TO CHANGE IS IN THIS FILE.
   Edit the text between the ` marks, save, refresh. Nothing else to touch.
   ───────────────────────────────────────────────────────────────────────────── */

window.WORDS = {

  /* THEIR PHOTO
     Replace the file photo.jpg with the real picture (same name) and you are done.
     focus = which point of the picture sits in the middle of the moon:
             first number  0 = far left … 1 = far right
             second number 0 = top      … 1 = bottom
     zoom  = 1 shows as much as fits, 1.3 goes closer. */
  photo: { src: `photo.jpg`, alt: `Pooja and Abhishekh`, focus: [0.5, 0.5], zoom: 1 },

  /* Optional: put a song file next to this one (say, song.mp3) and write its name
     here to play it instead of the built-in music. */
  song: ``,

  engagedOn: `2026-11-24`,

  /* 1. The first screen */
  gate: {
    name: `Pooja,`,
    line: `every pooja begins with a lamp. This one is yours to light.`,
    hint: `Touch the lamp`,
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
    two: { word: `पूजा`, title: `The prayer`, means: `The lamp, the flowers, the bell, all of it.` },
    then: `Inside every pooja, there is an abhishek.`,
    last: `Our names knew before we did.`,
  },

  /* 4. The month, as the moon saw it (night 0 is 24 November, night 30 is 24 December) */
  month: [
    { night: 0,  text: `The day we got engaged, the moon came up full. It was Dev Deepawali, the night the gods come down to the river to light their own lamps.` },
    { night: 7,  text: `A week later, half of it was gone. I already had my other half.` },
    { night: 15, text: `Then came a night with no moon at all. You would never have guessed it from my face.` },
    { night: 23, text: `After that it grew back, a little more each night. I know the feeling.` },
    { night: 30, text: `And here it is, full again. It went 2.6 million kilometres to get back to us, and it has not come this close in almost nine years.` },
  ],

  /* 5. Under the photo */
  photoLine: { hindi: `चाँद भी पूरा, हम भी पूरे।`, english: `The moon is whole. So are we.` },

  /* 6. The letter */
  letter: {
    to: `Pooja,`,
    body: [
      `One month. Thirty mornings of waking up engaged to you, and I still grin like an idiot every time I remember.`,
      `I wanted to give you something for today, and flowers only last a week. So here is a river, a sky full of lamps, and the same moon that was up there the day we got engaged. It is yours. Come back to it whenever you like.`,
      `Thank you for choosing me. Thank you for being so easy to love. I know there will be long days, and silly fights, and a guest list that makes us both want to run away. I want all of it, as long as it’s with you.`,
      `One full moon down. A lifetime of them to go.`,
    ],
    from: `Yours,`,
    sign: `Abhishekh`,
  },

  /* 7. The river: one promise for each day */
  river: {
    title: `Thirty days, thirty promises`,
    hint: `Slide your finger across the water`,
    done: `All thirty. In writing. You can hold me to them.`,
    readAll: `Read them all`,
    close: `Back to the river`,
    promises: [
      `The last bite is yours. Always.`,
      `I’ll send the “reached home” text. Every single time.`,
      `Your chai, exactly how you like it, for life.`,
      `You get the window seat.`,
      `I won’t watch the next episode without you.`,
      `We can fight about the AC. You can win.`,
      `I’ll say sorry first. At least half the time.`,
      `I’ll retake the photo until you like it.`,
      `When you’re cold, my jacket. No questions.`,
      `I’ll ask about your day and wait for the long version.`,
      `Your family’s calls get picked up on the first ring.`,
      `I’ll dance at our wedding. Badly, but I’ll dance.`,
      `If you can’t sleep, wake me up.`,
      `Your dreams go on the same list as mine.`,
      `I’ll tell you when there’s something in your teeth.`,
      `Rain means pakode. That’s a house rule now.`,
      `On bad days I’ll just sit next to you.`,
      `In antakshari, I’m always on your team.`,
      `I’ll carry the heavy bag. And the light one.`,
      `You can steal the blanket. I’ll complain, but you can.`,
      `I’ll learn to cook one thing really, really well.`,
      `Every trip we keep postponing, we’re taking.`,
      `I’ll look up from my phone when you talk.`,
      `Your secrets are safe with me. So is your charger.`,
      `When you doubt yourself, ask me. I never have.`,
      `I’ll remember the small dates too. See: today.`,
      `I’ll hold your hand in every waiting room.`,
      `We’ll get old. We won’t get boring.`,
      `We got engaged on a Tuesday. I’ll choose you on all the others too.`,
      `Every full moon: you, me, and a lamp.`,
    ],
  },

  /* 8. The end */
  finale: {
    big: `Happy one month, Pooja.`,
    lookUp: `Now put this down, go outside, and look up.`,
    tonight: `The real one is waiting for you.`,             // shown on a full-moon night
    otherwise: `The next full moon is on {date}. Meet me under it.`, // shown on every other day
    sign: `Abhishekh`,
    again: `Light it again`,
  },
};
