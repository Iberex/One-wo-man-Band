const STATE_LOADING = "loading";
const STATE_RUNNING = "running";
const ALL_STATES = [STATE_LOADING, STATE_RUNNING];
let state = STATE_LOADING;
let $state;
let $canvas;
let video, ctx;
let poses = [];
let bodyPose;

let frameCount = 0;
let lastFPSTime = performance.now();
let prevLeftAngle = 0;
let prevRightAngle = 0;
let prevLeftLegAngle = 0;
let prevRightLegAngle = 0;
let linksSvg, lineSynth, lineDrum, lineVoice, lineBass;

const LEFT_SMOOTH = 0.35;
const RIGHT_SMOOTH = 0.18;
const MAX_ANGLE_DELTA = 15;

const IGNORE_RIGHT_LEG = true;

const bpm = 120;
let beatDuration = (60 / bpm) * 1000;
const DRUM_THRESHOLD = 50;
let drumPlaying = false;
let pendingDrumAction = null;
let lastLeftAngleRaw = 0;
const MOVEMENT_DELTA_THRESHOLD = 3;
const INACTIVITY_DURATION_MS = 2000;
let lastMovementTime = performance.now();
let initialStarted = false;
const drum = new Audio("audio/bj-syn.mp3");
drum.loop = true;
const BASS_THRESHOLD = 50;
let bassPlaying = false;
let pendingBassAction = null;
let lastRightAngleRaw = 0;
let rightInitialStarted = false;
let lastRightMovementTime = performance.now();
const RIGHT_INACTIVITY_DURATION_MS = 2000;
const bass = new Audio("audio/bj-bass.mp3");
bass.loop = true;
let rightArmWasHigh = false;
let bassNeedsReset = false;
const LEG_THRESHOLD = 30;
let synthPlaying = false;
let pendingSynthAction = null;
let lastLeftLegAngleRaw = 0;
const LEG_MOVEMENT_DELTA_THRESHOLD = 3;
let legInitialStarted = false;
let lastLegMovementTime = performance.now();
const LEG_INACTIVITY_DURATION_MS = 2000;
const synth = new Audio("audio/bj-drum.mp3");
synth.loop = true;
let voicePlaying = false,
  pendingVoiceAction = null,
  lastHeadPosRaw = 0;
let headInitialStarted = false,
  lastHeadMovementTime = performance.now();
let headWasOutside = false,
  voiceNeedsReset = false;

const HEAD_THRESHOLD = 2;
const HEAD_INACTIVITY_DURATION_MS = 2000;
const HEAD_MOVEMENT_DELTA_THRESHOLD = 2;
const voice = new Audio("audio/bj-voice.mp3");
voice.loop = true;

const mjCard = document.getElementById("Michael-Jackson");
const swCard = document.getElementById("Stevie-Wonder");
const queenCard = document.getElementById("Queen");

const setBPM = (newBPM) => {
  if (newBPM > 0) beatDuration = (60 / newBPM) * 1000;
};

const setAudioForArtist = (artist) => {
  if (artist === "Michael-Jackson") {
    drum.src = "audio/bj-syn.mp3";
    bass.src = "audio/bj-bass.mp3";
    synth.src = "audio/bj-drum.mp3";
    voice.src = "audio/bj-voice.mp3";
  } else if (artist === "Stevie-Wonder") {
    drum.src = "audio/il-syn.mp3";
    bass.src = "audio/il-bass.mp3";
    synth.src = "audio/il-drum.mp3";
    voice.src = "audio/il-voice.mp3";
  } else if (artist === "Queen") {
    drum.src = "audio/dq-syn.mp3";
    bass.src = "audio/dq-bass.mp3";
    synth.src = "audio/dq-drum.mp3";
    voice.src = "audio/dq-voice.mp3";
  }

  drum.loop = true;
  bass.loop = true;
  synth.loop = true;
  voice.loop = true;

  [drum, bass, synth, voice].forEach((a) => {
    a.pause();
    a.currentTime = 0;
  });
};

const scheduleDrum = (action) => {
  if (!isStickmanVisible()) return;
  if (pendingDrumAction === action) return;
  const now = performance.now();
  const nextBeatTime = Math.ceil(now / beatDuration) * beatDuration;
  pendingDrumAction = action;
  setTimeout(() => {
    if (action === "start" && !drumPlaying) {
      drum.play().catch(() => {});
      drumPlaying = true;
    } else if (action === "stop" && drumPlaying) {
      drum.pause();
      drum.currentTime = 0;
      drumPlaying = false;
      initialStarted = false;
    }
    pendingDrumAction = null;
  }, nextBeatTime - now);
};

const scheduleSynth = (action) => {
  if (!isStickmanVisible()) return;
  if (pendingSynthAction === action) return;
  const now = performance.now();
  const nextBeatTime = Math.ceil(now / beatDuration) * beatDuration;
  pendingSynthAction = action;
  setTimeout(() => {
    if (action === "start" && !synthPlaying) {
      synth.play().catch(() => {});
      synthPlaying = true;
    } else if (action === "stop" && synthPlaying) {
      synth.pause();
      synth.currentTime = 0;
      synthPlaying = false;
      legInitialStarted = false;
    }
    pendingSynthAction = null;
  }, nextBeatTime - now);
};

const scheduleBass = (action) => {
  if (!isStickmanVisible()) return;
  if (pendingBassAction === action) return;
  const now = performance.now();
  const nextBeatTime = Math.ceil(now / beatDuration) * beatDuration;
  pendingBassAction = action;
  setTimeout(() => {
    if (action === "start" && !bassPlaying) {
      bass.play().catch(() => {});
      bassPlaying = true;
    } else if (action === "stop" && bassPlaying) {
      bass.pause();
      bass.currentTime = 0;
      bassPlaying = false;
      rightInitialStarted = false;
    }
    pendingBassAction = null;
  }, nextBeatTime - now);
};
const scheduleVoice = (action) => {
  if (!isStickmanVisible()) return;
  if (pendingVoiceAction === action) return;
  const now = performance.now();
  const nextBeatTime = Math.ceil(now / beatDuration) * beatDuration;
  pendingVoiceAction = action;
  setTimeout(() => {
    if (action === "start" && !voicePlaying) {
      voice.play().catch(() => {});
      voicePlaying = true;
    } else if (action === "stop" && voicePlaying) {
      voice.pause();
      voice.currentTime = 0;
      voicePlaying = false;
      headInitialStarted = false;
    }
    pendingVoiceAction = null;
  }, nextBeatTime - now);
};

const handleArmInactivity = (currentAngle) => {
  if (!isStickmanVisible()) return;
  const now = performance.now();
  const delta = currentAngle - lastLeftAngleRaw;
  lastLeftAngleRaw = currentAngle;
  if (!initialStarted && currentAngle > DRUM_THRESHOLD && !drumPlaying) {
    scheduleDrum("start");
    initialStarted = true;
    lastMovementTime = now;
    drum.volume = 1;
    return;
  }
  if (Math.abs(delta) > MOVEMENT_DELTA_THRESHOLD) {
    lastMovementTime = now;
    if (drumPlaying) {
      drum.volume = 1;
    }
  }
  if (drumPlaying) {
    const elapsed = now - lastMovementTime;
    if (elapsed >= INACTIVITY_DURATION_MS) {
      drum.volume = 0;
      scheduleDrum("stop");
    } else {
      const remaining = INACTIVITY_DURATION_MS - elapsed;
      const fraction = remaining / INACTIVITY_DURATION_MS;
      const FADE_START = 0.5;
      let volume;
      if (fraction > FADE_START) {
        volume = 1;
      } else {
        volume = fraction / FADE_START;
      }
      drum.volume = Math.max(0, Math.min(1, volume));
    }
  }
};
const handleLegInactivity = (currentAngle) => {
  const now = performance.now();
  const delta = currentAngle - lastLeftLegAngleRaw;
  lastLeftLegAngleRaw = currentAngle;
  if (!legInitialStarted && currentAngle > LEG_THRESHOLD && !synthPlaying) {
    scheduleSynth("start");
    legInitialStarted = true;
    lastLegMovementTime = now;
    synth.volume = 1;
    return;
  }
  if (Math.abs(delta) > LEG_MOVEMENT_DELTA_THRESHOLD) {
    lastLegMovementTime = now;
    if (synthPlaying) synth.volume = 1;
  }
  if (synthPlaying) {
    const elapsed = now - lastLegMovementTime;
    if (elapsed >= LEG_INACTIVITY_DURATION_MS) {
      synth.volume = 0;
      scheduleSynth("stop");
    } else {
      const remaining = LEG_INACTIVITY_DURATION_MS - elapsed;
      const fraction = remaining / LEG_INACTIVITY_DURATION_MS;
      const FADE_START = 0.5;
      let volume;
      if (fraction > FADE_START) volume = 1;
      else volume = fraction / FADE_START;
      synth.volume = Math.max(0, Math.min(1, volume));
    }
  }
};
const handleRightArmInactivity = (currentAngle) => {
  const now = performance.now();
  const delta = currentAngle - lastRightAngleRaw;
  lastRightAngleRaw = currentAngle;
  const high = currentAngle > BASS_THRESHOLD;
  if (
    !rightInitialStarted &&
    high &&
    !rightArmWasHigh &&
    !bassNeedsReset &&
    !bassPlaying
  ) {
    scheduleBass("start");
    rightInitialStarted = true;
    lastRightMovementTime = now;
    bass.volume = 1;
    rightArmWasHigh = high;
    return;
  }
  if (Math.abs(delta) > MOVEMENT_DELTA_THRESHOLD) {
    lastRightMovementTime = now;
    if (bassPlaying) bass.volume = 1;
  }
  if (bassPlaying) {
    const elapsed = now - lastRightMovementTime;
    if (elapsed >= RIGHT_INACTIVITY_DURATION_MS) {
      bass.volume = 0;
      scheduleBass("stop");
      bassNeedsReset = true;
    } else {
      const remaining = RIGHT_INACTIVITY_DURATION_MS - elapsed;
      const fraction = remaining / RIGHT_INACTIVITY_DURATION_MS;
      const FADE_START = 0.5;
      let volume;
      if (fraction > FADE_START) volume = 1;
      else volume = fraction / FADE_START;
      bass.volume = Math.max(0, Math.min(1, volume));
    }
  }
  if (!high && bassNeedsReset) bassNeedsReset = false;
  rightArmWasHigh = high;
};
const handleHeadInactivity = (currentPos) => {
  const now = performance.now();
  const quant = Math.round(currentPos * 10) / 10;
  const delta = quant - lastHeadPosRaw;
  lastHeadPosRaw = quant;
  const outside = Math.abs(quant) > HEAD_THRESHOLD;

  if (voiceNeedsReset && !outside) voiceNeedsReset = false;

  if (
    !headInitialStarted &&
    outside &&
    !headWasOutside &&
    !voiceNeedsReset &&
    !voicePlaying
  ) {
    scheduleVoice("start");
    headInitialStarted = true;
    lastHeadMovementTime = now;
    voice.volume = 1;
  }

  if (Math.abs(delta) > HEAD_MOVEMENT_DELTA_THRESHOLD) {
    lastHeadMovementTime = now;
    if (voicePlaying) voice.volume = 1;
  }

  if (voicePlaying) {
    const elapsed = now - lastHeadMovementTime;
    if (elapsed > HEAD_INACTIVITY_DURATION_MS) {
      voice.volume = 0;
      scheduleVoice("stop");
      voiceNeedsReset = true;
    } else {
      const remain = HEAD_INACTIVITY_DURATION_MS - elapsed;
      const ratio = remain / HEAD_INACTIVITY_DURATION_MS;
      const FADE_START = 0.5;
      const volume = ratio > FADE_START ? 1 : ratio / FADE_START;
      voice.volume = Math.max(0, Math.min(1, volume));
    }
  }

  headWasOutside = outside;
};

const headEl = document.getElementById("head");
const leftArmEl = document.getElementById("leftArm");
const rightArmEl = document.getElementById("rightArm");

const setState = (value) => {
  state = value;
  if ($state) $state.textContent = state;
  document.documentElement.classList.remove(...ALL_STATES);
  document.documentElement.classList.add(state);
};

const preload = async () => {
  setState(STATE_LOADING);
  requestAnimationFrame(draw);
  bodyPose = await ml5.bodyPose("BlazePose");
  setup();
};

const setup = async () => {
  ctx = $canvas.getContext("2d");
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480 },
  });
  video = document.getElementById("video") || document.createElement("video");
  video.srcObject = stream;
  video.width = 640;
  video.height = 480;
  await video.play();
  $canvas.width = video.width;
  $canvas.height = video.height;
  bodyPose.detectStart(video, (results) => {
    poses = results;
  });
  setState(STATE_RUNNING);
};

const isStickmanVisible = () => {
  const stickman = document.getElementById("stickmanApp");
  return stickman && !stickman.classList.contains("hidden");
};

const draw = () => {
  frameCount++;
  const currentTime = performance.now();

  if (currentTime - lastFPSTime >= 1000) {
    frameCount = 0;
    lastFPSTime = currentTime;
  }

  if (state === STATE_RUNNING && isStickmanVisible()) {
    if (video && ctx) ctx.drawImage(video, 0, 0, $canvas.width, $canvas.height);

    ctx.fillStyle = "red";
    if (poses && poses.length) {
      const pose = poses[0];
      if (pose && pose.keypoints) {
        pose.keypoints.forEach((keypoint) => {
          const kx = keypoint.x || (keypoint.position && keypoint.position.x);
          const ky = keypoint.y || (keypoint.position && keypoint.position.y);
          const conf =
            keypoint.confidence ||
            keypoint.score ||
            (keypoint.position && keypoint.position.confidence) ||
            0;
          if (conf > 0.2 && kx != null && ky != null) {
            ctx.beginPath();
            ctx.arc(kx, ky, 6, 0, 2 * Math.PI);
            ctx.fill();
          }
        });

        const findKP = (names) => {
          for (const n of names) {
            const kp = pose.keypoints.find((p) => {
              if (!p) return false;
              const cands = [p.part, p.name, p.label];
              for (const c of cands) {
                if (!c) continue;
                if (c === n) return true;
                if (String(c).toLowerCase() === String(n).toLowerCase())
                  return true;
              }
              return false;
            });
            if (kp) return kp;
          }
          return null;
        };

        const conf = (k) =>
          (k &&
            (k.confidence || k.score || k.score === 0
              ? k.confidence || k.score
              : 0)) ||
          0;

        const angleDeg = (a, b) => {
          const ay = a.y || (a.position && a.position.y);
          const ax = a.x || (a.position && a.position.x);
          const by = b.y || (b.position && b.position.y);
          const bx = b.x || (b.position && b.position.x);
          if (ay == null || ax == null || by == null || bx == null) return null;
          const ang = Math.atan2(by - ay, bx - ax);
          return (ang * 180) / Math.PI;
        };

        const lHip = findKP(["leftHip", "left_hip"]);
        const lKnee = findKP(["leftKnee", "left_knee"]);
        const lAnkle = findKP(["leftAnkle", "left_ankle"]);
        const rHip = findKP(["rightHip", "right_hip"]);
        const rKnee = findKP(["rightKnee", "right_knee"]);
        const rAnkle = findKP(["rightAnkle", "right_ankle"]);
        const lShoulder = findKP(["leftShoulder", "left_shoulder"]);
        const lElbow = findKP(["leftElbow", "left_elbow"]);
        const lWrist = findKP(["leftWrist", "left_wrist"]);
        const rShoulder = findKP(["rightShoulder", "right_shoulder"]);
        const rElbow = findKP(["rightElbow", "right_elbow"]);
        const rWrist = findKP(["rightWrist", "right_wrist"]);

        // hoofd-keypoint (meestal "nose" bij BlazePose)
        const headKP = findKP(["nose", "head", "face"]);

        const leftLegEl = document.getElementById("leftLeg");
        const rightLegEl = document.getElementById("rightLeg");
        const leftArmEl2 = leftArmEl;
        const rightArmEl2 = rightArmEl;

        const processLeg = (
          hip,
          knee,
          ankle,
          prevAngle,
          smooth,
          legEl,
          mirror = false,
          instant = false
        ) => {
          if (!(hip && (knee || ankle))) {
            legEl.setAttribute("transform", `translate(0,30) rotate(0 0 0)`);
            return 0;
          }
          const joint = knee && conf(knee) > 0.2 ? knee : ankle;
          let ang = angleDeg(hip, joint);
          if (ang == null) return prevAngle;
          let normalized = 90 - ang;
          if (mirror) normalized = -normalized;
          const limited = Math.max(-60, Math.min(60, normalized));
          if (instant) {
            legEl.setAttribute(
              "transform",
              `translate(0,30) rotate(${limited} 0 0)`
            );
            return limited;
          }
          let delta = limited - prevAngle;
          if (Math.abs(delta) > MAX_ANGLE_DELTA)
            delta = Math.sign(delta) * MAX_ANGLE_DELTA;
          const target = prevAngle + delta;
          const angle = prevAngle + (target - prevAngle) * smooth;
          legEl.setAttribute(
            "transform",
            `translate(0,30) rotate(${angle} 0 0)`
          );
          return angle;
        };

        const processArm = (
          shoulder,
          elbow,
          wrist,
          prevAngle,
          armEl,
          smooth,
          invert = true
        ) => {
          if (!(shoulder && (elbow || wrist))) {
            armEl.setAttribute("transform", `translate(0,20) rotate(0 0 -30)`);
            return prevAngle;
          }
          const joint = elbow && conf(elbow) > 0.2 ? elbow : wrist;
          let ang = angleDeg(shoulder, joint);
          if (ang == null) return prevAngle;
          if (invert) ang = -ang;
          const limited = Math.max(-60, Math.min(60, ang));
          const T = 20;
          let discrete = 0;
          if (limited > T) discrete = 60;
          else if (limited < -T) discrete = -60;
          let delta = discrete - prevAngle;
          if (Math.abs(delta) > MAX_ANGLE_DELTA)
            delta = Math.sign(delta) * MAX_ANGLE_DELTA;
          const target = prevAngle + delta;
          const angle = prevAngle + (target - prevAngle) * smooth;
          armEl.setAttribute(
            "transform",
            `translate(0,20) rotate(${angle} 0 -30)`
          );
          return angle;
        };

        prevLeftLegAngle = processLeg(
          lHip,
          lKnee,
          lAnkle,
          prevLeftLegAngle,
          LEFT_SMOOTH,
          leftLegEl
        );
        handleLegInactivity(prevLeftLegAngle);
        if (!IGNORE_RIGHT_LEG) {
          prevRightLegAngle = processLeg(
            rHip,
            rKnee,
            rAnkle,
            prevRightLegAngle,
            LEFT_SMOOTH,
            rightLegEl,
            false,
            true
          );
        } else if (rightLegEl) {
          rightLegEl.setAttribute("transform", `translate(0,30) rotate(0 0 0)`);
        }

        const oldLeft = prevLeftAngle;
        prevLeftAngle = processArm(
          lShoulder,
          lElbow,
          lWrist,
          prevLeftAngle,
          leftArmEl2,
          LEFT_SMOOTH,
          true
        );
        handleArmInactivity(prevLeftAngle);
        prevRightAngle = processArm(
          rShoulder,
          rElbow,
          rWrist,
          prevRightAngle,
          rightArmEl2,
          LEFT_SMOOTH,
          false
        );
        handleRightArmInactivity(prevRightAngle);

        if (headKP) {
          const hx = headKP.x || (headKP.position && headKP.position.x);
          if (hx != null) handleHeadInactivity(hx);
        }
      }
    }
  }
  requestAnimationFrame(draw);
};
const initMarquee = () => {
  const container = document.querySelector("#vinylPage .background-text");
  if (!container) return;
  const rows = container.querySelectorAll(".bg-row");

  rows.forEach((row, index) => {
    const original = row.innerHTML;
    row.innerHTML = original + original;
    requestAnimationFrame(() => {
      const halfWidth = row.scrollWidth / 2;
      if (!halfWidth) return;
      const pxPerSec = 60;
      const duration = halfWidth / pxPerSec;
      const even = index % 2 === 0;

      const fromX = even ? 0 : -halfWidth;
      const toX = even ? -halfWidth : 0;
      if (!window.gsap) return;
      window.gsap.set(row, { x: fromX });
      window.gsap.to(row, {
        x: toX,
        duration,
        ease: "none",
        repeat: -1,
        onRepeat: () => {
          window.gsap.set(row, { x: fromX });
        },
      });
    });
  });
};
const startMarqueeWhenReady = () => {
  if (window.gsap) {
    initMarquee();
  } else {
    setTimeout(startMarqueeWhenReady, 50);
  }
};

const OpenSelectionMenu = () => {
  const menu = document.getElementById("SelectionMenu");
  const vinylPage = document.getElementById("vinylPage");
  const btnvinylPage = document.querySelector(".hero");

  if (!btnvinylPage || !menu || !vinylPage) {
    console.error("Missing elements:", {
      btnvinylPageExists: !!btnvinylPage,
      menuExists: !!menu,
      vinylPageExists: !!vinylPage,
    });
    return;
  }

  btnvinylPage.addEventListener("click", () => {
    gsap.to(vinylPage, {
      duration: 0.5,
      opacity: 0,
      onComplete: () => {
        vinylPage.classList.add("hidden");
        vinylPage.style.opacity = "";
        menu.classList.remove("hidden");
        gsap.fromTo(menu, { opacity: 0 }, { opacity: 1, duration: 0.5 });
      },
    });
  });
};

const openArtistStickman = (artistCard, artistName) => {
  if (!artistCard) return;
  artistCard.addEventListener("click", () => {
    setAudioForArtist(artistName);
    const menu = document.getElementById("SelectionMenu");
    const stickmanApp = document.getElementById("stickmanApp");
    if (!menu || !stickmanApp) return;

    gsap.to(menu, {
      duration: 0.5,
      opacity: 0,
      onComplete: () => {
        menu.classList.add("hidden");
        menu.style.opacity = "";
        stickmanApp.classList.remove("hidden");
        gsap.fromTo(stickmanApp, { opacity: 0 }, { opacity: 1, duration: 0.5 });
      },
    });
  });
};

const init = () => {
  $canvas = document.querySelector("#canvas");
  $state = document.querySelector("#state");
  linksSvg = document.getElementById("links");

  startMarqueeWhenReady();
  preload();
  const title = document.getElementById("enterStickman");
  if (title) {
    title.addEventListener("mouseenter", () =>
      title.classList.add("active-hover")
    );
    title.addEventListener("mouseleave", () =>
      title.classList.remove("active-hover")
    );
  }
  OpenSelectionMenu();
  openArtistStickman(mjCard, "Michael-Jackson");
  openArtistStickman(swCard, "Stevie-Wonder");
  openArtistStickman(queenCard, "Queen");
};
init();
