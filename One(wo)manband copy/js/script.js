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
let prevHeadAngle = 0;
let linksSvg, lineSynth, lineDrum, lineVoice, lineBass;

let tlLeftArmPulse = null;
let tlLeftLegPulse = null;
let tlRightArmPulse = null;
let tlHeadPulse = null;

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

// gevoeligheid hoofdbeweging: nog hogere drempel, je moet duidelijker bewegen
const HEAD_THRESHOLD = 2;
const HEAD_INACTIVITY_DURATION_MS = 2000;
const HEAD_MOVEMENT_DELTA_THRESHOLD = 10;
const voice = new Audio("audio/bj-voice.mp3");
voice.loop = true;
const SHOULDER_REAL_WIDTH_M = 0.4;
const CAMERA_FOV_DEG = 60;
const HEAD_MIN_DISTANCE_M = 2.0;
let headTooClose = false;
let headDistanceM = null;
const HEAD_ROTATION_LIMIT = 20;
const HEAD_TRANSLATE_X = 0;
const HEAD_TRANSLATE_Y = 0;
const HEAD_FALLBACK_VIDEO_WIDTH = 640;

const mjCard = document.getElementById("Michael-Jackson");
const swCard = document.getElementById("Stevie-Wonder");
const queenCard = document.getElementById("Queen");

const setState = (value) => {
  state = value;
  if ($state) $state.textContent = state;
  document.documentElement.classList.remove(...ALL_STATES);
  document.documentElement.classList.add(state);
};

const isStickmanVisible = () => {
  const stickman = document.getElementById("stickmanApp");
  return stickman && !stickman.classList.contains("hidden");
};

const setAudioForArtist = (artist) => {
  const audioMap = {
    "Michael-Jackson": {
      drum: "bj-syn",
      bass: "bj-bass",
      synth: "bj-drum",
      voice: "bj-voice",
    },
    "Stevie-Wonder": {
      drum: "il-syn",
      bass: "il-bass",
      synth: "il-drum",
      voice: "il-voice",
    },
    Queen: {
      drum: "dq-syn",
      bass: "dq-bass",
      synth: "dq-drum",
      voice: "dq-voice",
    },
  };

  const audio = audioMap[artist];
  if (audio) {
    drum.src = `audio/${audio.drum}.mp3`;
    bass.src = `audio/${audio.bass}.mp3`;
    synth.src = `audio/${audio.synth}.mp3`;
    voice.src = `audio/${audio.voice}.mp3`;
    [drum, bass, synth, voice].forEach((a) => {
      a.pause();
      a.currentTime = 0;
    });
  }
};

const scheduleAudio = (
  audio,
  action,
  playing,
  setPending,
  setPlaying,
  resetFlag
) => {
  if (!isStickmanVisible() || setPending() === action) return;
  const now = performance.now();
  const nextBeatTime = Math.ceil(now / beatDuration) * beatDuration;
  setPending(action);
  setTimeout(() => {
    if (action === "start" && !playing()) {
      audio.play().catch(() => {});
      setPlaying(true);
    } else if (action === "stop" && playing()) {
      audio.pause();
      audio.currentTime = 0;
      setPlaying(false);
      if (resetFlag) resetFlag(false);
    }
    setPending(null);
  }, nextBeatTime - now);
};

const scheduleDrum = (action) => {
  scheduleAudio(
    drum,
    action,
    () => drumPlaying,
    (val) =>
      val === undefined ? pendingDrumAction : (pendingDrumAction = val),
    (val) => {
      drumPlaying = val;
      if (!val) initialStarted = false;
    }
  );
};

const scheduleBass = (action) => {
  scheduleAudio(
    bass,
    action,
    () => bassPlaying,
    (val) =>
      val === undefined ? pendingBassAction : (pendingBassAction = val),
    (val) => {
      bassPlaying = val;
      if (!val) rightInitialStarted = false;
    }
  );
};

const scheduleSynth = (action) => {
  scheduleAudio(
    synth,
    action,
    () => synthPlaying,
    (val) =>
      val === undefined ? pendingSynthAction : (pendingSynthAction = val),
    (val) => {
      synthPlaying = val;
      if (!val) legInitialStarted = false;
    }
  );
};

const scheduleVoice = (action) => {
  scheduleAudio(
    voice,
    action,
    () => voicePlaying,
    (val) =>
      val === undefined ? pendingVoiceAction : (pendingVoiceAction = val),
    (val) => {
      voicePlaying = val;
      if (!val) headInitialStarted = false;
    }
  );
};

const handleInactivity = (
  currentValue,
  lastValue,
  setLastValue,
  threshold,
  playing,
  audio,
  schedule,
  elementSelector,
  pulse,
  setPulse,
  movementDelta,
  inactivityDuration,
  initialStarted,
  setInitialStarted,
  lastTime,
  setLastTime,
  isLeg = false,
  isHead = false
) => {
  if (!isStickmanVisible()) return;
  const now = performance.now();
  const delta = currentValue - lastValue;
  setLastValue(currentValue);

  if (!initialStarted && currentValue > threshold && !playing) {
    schedule("start");
    setInitialStarted(true);
    setLastTime(now);
    audio.volume = 1;
    return;
  }

  if (Math.abs(delta) > movementDelta) {
    setLastTime(now);
    if (playing) {
      audio.volume = 1;
      if (!pulse && window.gsap) {
        const el = document.querySelector(elementSelector);
        if (el) {
          const tl = window.gsap.to(el, {
            scale: 1.05,
            duration: 0.15,
            yoyo: true,
            repeat: 1,
            transformOrigin: "50% 50%",
            onComplete: () => setPulse(null),
          });
          setPulse(tl);
        }
      }
    }
  }

  if (playing) {
    const elapsed = now - lastTime;
    if (elapsed >= inactivityDuration) {
      audio.volume = 0;
      schedule("stop");
      const el = document.querySelector(elementSelector);
      if (el && window.gsap) window.gsap.to(el, { scale: 1, duration: 0.2 });
    } else {
      const remaining = inactivityDuration - elapsed;
      const fraction = remaining / inactivityDuration;
      const volume = fraction > 0.5 ? 1 : fraction / 0.5;
      audio.volume = Math.max(0, Math.min(1, volume));
    }
  }
};

const handleArmInactivity = (currentAngle) => {
  handleInactivity(
    currentAngle,
    lastLeftAngleRaw,
    (v) => (lastLeftAngleRaw = v),
    DRUM_THRESHOLD,
    drumPlaying,
    drum,
    scheduleDrum,
    ".syn-top-left",
    tlLeftArmPulse,
    (v) => (tlLeftArmPulse = v),
    MOVEMENT_DELTA_THRESHOLD,
    INACTIVITY_DURATION_MS,
    initialStarted,
    (v) => (initialStarted = v),
    lastMovementTime,
    (v) => (lastMovementTime = v)
  );
};

const handleLegInactivity = (currentAngle) => {
  handleInactivity(
    currentAngle,
    lastLeftLegAngleRaw,
    (v) => (lastLeftLegAngleRaw = v),
    LEG_THRESHOLD,
    synthPlaying,
    synth,
    scheduleSynth,
    ".drum-bottom-left",
    tlLeftLegPulse,
    (v) => (tlLeftLegPulse = v),
    LEG_MOVEMENT_DELTA_THRESHOLD,
    LEG_INACTIVITY_DURATION_MS,
    legInitialStarted,
    (v) => (legInitialStarted = v),
    lastLegMovementTime,
    (v) => (lastLegMovementTime = v),
    true
  );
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
    if (bassPlaying) {
      bass.volume = 1;
      if (!tlRightArmPulse && window.gsap) {
        const el = document.querySelector(".bass-bottom-right");
        if (el) {
          tlRightArmPulse = window.gsap.to(el, {
            scale: 1.05,
            duration: 0.15,
            yoyo: true,
            repeat: 1,
            transformOrigin: "50% 50%",
            onComplete: () => (tlRightArmPulse = null),
          });
        }
      }
    }
  }

  if (bassPlaying) {
    const elapsed = now - lastRightMovementTime;
    if (elapsed >= RIGHT_INACTIVITY_DURATION_MS) {
      bass.volume = 0;
      scheduleBass("stop");
      bassNeedsReset = true;
      const el = document.querySelector(".bass-bottom-right");
      if (el && window.gsap) window.gsap.to(el, { scale: 1, duration: 0.2 });
    } else {
      const remaining = RIGHT_INACTIVITY_DURATION_MS - elapsed;
      const fraction = remaining / RIGHT_INACTIVITY_DURATION_MS;
      const volume = fraction > 0.5 ? 1 : fraction / 0.5;
      bass.volume = Math.max(0, Math.min(1, volume));
    }
  }

  if (!high && bassNeedsReset) bassNeedsReset = false;
  rightArmWasHigh = high;
};

const handleHeadInactivity = (currentX) => {
  const now = performance.now();
  const quant = Math.round(currentX * 10) / 10;

  if (lastHeadPosRaw === 0) {
    lastHeadPosRaw = quant;
    return;
  }

  const delta = quant - lastHeadPosRaw;
  lastHeadPosRaw = quant;
  const moved = Math.abs(delta) > HEAD_MOVEMENT_DELTA_THRESHOLD;

  if (!headInitialStarted && moved && !voicePlaying) {
    scheduleVoice("start");
    headInitialStarted = true;
    lastHeadMovementTime = now;
    voice.volume = 1;
    return;
  }

  if (moved) {
    lastHeadMovementTime = now;
    if (voicePlaying) voice.volume = 1;
  }

  if (voicePlaying) {
    const elapsed = now - lastHeadMovementTime;
    if (elapsed >= HEAD_INACTIVITY_DURATION_MS) {
      voice.volume = 0;
      scheduleVoice("stop");
      headInitialStarted = false;
    } else {
      const remaining = HEAD_INACTIVITY_DURATION_MS - elapsed;
      const fraction = remaining / HEAD_INACTIVITY_DURATION_MS;
      const volume = fraction > 0.5 ? 1 : fraction / 0.5;
      voice.volume = Math.max(0, Math.min(1, volume));
    }
  }
};

const setHeadTransform = (angle) => {
  const headEl = document.getElementById("head");
  if (headEl)
    headEl.setAttribute("transform", `translate(0,0) rotate(${angle} 0 0)`);
};

const processHead = (headKeypoint, prevAngle) => {
  if (!headKeypoint) {
    setHeadTransform(0);
    return 0;
  }

  const headX =
    headKeypoint.x || (headKeypoint.position && headKeypoint.position.x);
  if (headX == null) {
    setHeadTransform(prevAngle);
    return prevAngle;
  }

  const width = video ? video.width : HEAD_FALLBACK_VIDEO_WIDTH;
  const centerX = width / 2;
  const activeSpan = width / 3;
  const normalizedRaw = ((headX - centerX) / activeSpan) * HEAD_ROTATION_LIMIT;
  const normalized = Math.max(
    -HEAD_ROTATION_LIMIT,
    Math.min(HEAD_ROTATION_LIMIT, normalizedRaw)
  );

  let delta = normalized - prevAngle;
  if (Math.abs(delta) > MAX_ANGLE_DELTA) {
    delta = Math.sign(delta) * MAX_ANGLE_DELTA;
  }

  const target = prevAngle + delta;
  const angle = prevAngle + (target - prevAngle) * LEFT_SMOOTH;
  setHeadTransform(angle);
  return angle;
};

const processLeg = (hip, knee, ankle, prevAngle, legEl, mirror = false) => {
  if (!(hip && (knee || ankle))) {
    legEl.setAttribute("transform", `translate(0,30) rotate(0 0 0)`);
    return 0;
  }
  const conf = (k) => (k && (k.confidence || k.score || 0)) || 0;
  const joint = knee && conf(knee) > 0.2 ? knee : ankle;

  const angleDeg = (a, b) => {
    const ay = a.y || (a.position && a.position.y);
    const ax = a.x || (a.position && a.position.x);
    const by = b.y || (b.position && b.position.y);
    const bx = b.x || (b.position && b.position.x);
    if (ay == null || ax == null || by == null || bx == null) return null;
    return (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  };

  let ang = angleDeg(hip, joint);
  if (ang == null) return prevAngle;
  let normalized = 90 - ang;
  if (mirror) normalized = -normalized;
  const limited = Math.max(-60, Math.min(60, normalized));

  let delta = limited - prevAngle;
  if (Math.abs(delta) > MAX_ANGLE_DELTA)
    delta = Math.sign(delta) * MAX_ANGLE_DELTA;
  const target = prevAngle + delta;
  const angle = prevAngle + (target - prevAngle) * LEFT_SMOOTH;
  legEl.setAttribute("transform", `translate(0,30) rotate(${angle} 0 0)`);
  return angle;
};

const processArm = (
  shoulder,
  elbow,
  wrist,
  prevAngle,
  armEl,
  invert = true
) => {
  if (!(shoulder && (elbow || wrist))) {
    armEl.setAttribute("transform", `translate(0,20) rotate(0 0 -30)`);
    return prevAngle;
  }

  const conf = (k) => (k && (k.confidence || k.score || 0)) || 0;
  const joint = elbow && conf(elbow) > 0.2 ? elbow : wrist;

  const angleDeg = (a, b) => {
    const ay = a.y || (a.position && a.position.y);
    const ax = a.x || (a.position && a.position.x);
    const by = b.y || (b.position && b.position.y);
    const bx = b.x || (b.position && b.position.x);
    if (ay == null || ax == null || by == null || bx == null) return null;
    return (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  };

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
  const angle = prevAngle + (target - prevAngle) * LEFT_SMOOTH;
  armEl.setAttribute("transform", `translate(0,20) rotate(${angle} 0 -30)`);
  return angle;
};

const draw = () => {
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
                if (
                  c === n ||
                  String(c).toLowerCase() === String(n).toLowerCase()
                )
                  return true;
              }
              return false;
            });
            if (kp) return kp;
          }
          return null;
        };

        const lHip = findKP(["leftHip", "left_hip"]);
        const lKnee = findKP(["leftKnee", "left_knee"]);
        const lAnkle = findKP(["leftAnkle", "left_ankle"]);
        const lShoulder = findKP(["leftShoulder", "left_shoulder"]);
        const lElbow = findKP(["leftElbow", "left_elbow"]);
        const lWrist = findKP(["leftWrist", "left_wrist"]);
        const rShoulder = findKP(["rightShoulder", "right_shoulder"]);
        const rElbow = findKP(["rightElbow", "right_elbow"]);
        const rWrist = findKP(["rightWrist", "right_wrist"]);

        const leftLegEl = document.getElementById("leftLeg");
        const leftArmEl = document.getElementById("leftArm");
        const rightArmEl = document.getElementById("rightArm");

        if (leftLegEl) {
          prevLeftLegAngle = processLeg(
            lHip,
            lKnee,
            lAnkle,
            prevLeftLegAngle,
            leftLegEl
          );
          handleLegInactivity(prevLeftLegAngle);
        }

        if (leftArmEl) {
          prevLeftAngle = processArm(
            lShoulder,
            lElbow,
            lWrist,
            prevLeftAngle,
            leftArmEl,
            true
          );
          handleArmInactivity(prevLeftAngle);
        }

        if (rightArmEl) {
          prevRightAngle = processArm(
            rShoulder,
            rElbow,
            rWrist,
            prevRightAngle,
            rightArmEl,
            false
          );
          handleRightArmInactivity(prevRightAngle);
        }

        const headKeypoint = findKP(["nose", "head", "forehead"]);
        if (headKeypoint) {
          prevHeadAngle = processHead(headKeypoint, prevHeadAngle);
          handleHeadInactivity(headKeypoint.x);
        }
      }
    }
  }
  requestAnimationFrame(draw);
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

const initMarquee = () => {
  const container = document.querySelector("#vinylPage .background-text");
  if (!container) return;
  const rows = container.querySelectorAll(".bg-row");

  rows.forEach((row, index) => {
    const original = row.innerHTML;
    row.innerHTML = original + original;
    requestAnimationFrame(() => {
      const halfWidth = row.scrollWidth / 2;
      if (!halfWidth || !window.gsap) return;
      const duration = halfWidth / 60;
      const even = index % 2 === 0;
      const fromX = even ? 0 : -halfWidth;
      const toX = even ? -halfWidth : 0;
      window.gsap.set(row, { x: fromX });
      window.gsap.to(row, {
        x: toX,
        duration,
        ease: "none",
        repeat: -1,
        onRepeat: () => window.gsap.set(row, { x: fromX }),
      });
    });
  });
};

const startMarqueeWhenReady = () => {
  if (window.gsap) initMarquee();
  else setTimeout(startMarqueeWhenReady, 50);
};

const openSelectionMenu = () => {
  const vinylPage = document.getElementById("vinylPage");
  const menu = document.getElementById("SelectionMenu");
  const btnvinylPage = document.querySelector(".hero");

  if (btnvinylPage && menu && vinylPage) {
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
  }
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

$canvas = document.querySelector("#canvas");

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

openSelectionMenu();
openArtistStickman(
  document.getElementById("Michael-Jackson"),
  "Michael-Jackson"
);
openArtistStickman(document.getElementById("Stevie-Wonder"), "Stevie-Wonder");
openArtistStickman(document.getElementById("Queen"), "Queen");
