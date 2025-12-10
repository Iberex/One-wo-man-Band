window.addEventListener("load", () => {
  gsap.registerPlugin(ScrollTrigger, TextPlugin);

  // Scroll vinyl (laat je zoals het was)
  gsap.to(".vinyl-left", {
    rotation: 720,
    ease: "none",
    transformOrigin: "50% 50%",
    scrollTrigger: {
      trigger: document.body,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
    },
  });

  gsap.to(".vinyl-right", {
    rotation: 720,
    ease: "none",
    transformOrigin: "50% 50%",
    scrollTrigger: {
      trigger: document.body,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
    },
  });

  const title = document.querySelector(".hero .title");

  const phrases = ["One man Band", "One Woman Band"];

  let i = 0;
  function scrambleNext() {
    gsap.to(title, {
      duration: 1.8,
      text: phrases[i],
      ease: "none",
      scrambleText: { chars: "upperCase", revealDelay: 2, speed: 0.002 },
      onComplete: () => {
        i = (i + 1) % phrases.length;
        gsap.delayedCall(2, scrambleNext);
      },
    });
  }

  scrambleNext();
});
