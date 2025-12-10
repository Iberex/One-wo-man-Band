// Playtime counter variables

let playTimeSeconds = 0;
let playTimeInterval = null;
const PLAYTIME_MAX = 10;

function updatePlayTimeCounter() {
  const el = document.getElementById("playTimeCounter");
  const congratsEl = document.getElementById("playTimeCongrats");
  if (el) {
    el.textContent = `${playTimeSeconds}/${PLAYTIME_MAX} seconden`;
    if (playTimeSeconds >= PLAYTIME_MAX) {
      el.classList.add("playtime-full");
      if (congratsEl) {
        congratsEl.style.display = "block";
        congratsEl.classList.add("clickable");
        congratsEl.title = "Klik om je diploma te claimen!";
        if (typeof window.attachCongratsHandler === "function") {
          window.attachCongratsHandler();
        }
      }
    } else {
      el.classList.remove("playtime-full");
      if (congratsEl) {
        congratsEl.style.display = "none";
        congratsEl.classList.remove("clickable");
        congratsEl.title = "";
      }
    }
  }
}
// Diploma check logica
function markDiplomaAchieved() {
  const exp = window.selectedExperience || "twenty-one-pilots";
  const item = document.querySelector(
    `.diploma-item[data-experience="${exp}"]`
  );
  if (item) {
    item.classList.remove("failed");
    item.classList.add("passed");
    const cross = item.querySelector(".diploma-cross, .diploma-check");
    if (cross) {
      cross.textContent = "✔";
      cross.classList.remove("diploma-cross");
      cross.classList.add("diploma-check");
    }
    const song = item.querySelector(".diploma-song");
    const artist = item.querySelector(".diploma-artist");
    if (song) {
      song.style.opacity = "1";
      song.style.color = "#1600cf";
      song.style.textDecoration = "none";
    }
    if (artist) {
      artist.style.opacity = "1";
      artist.style.color = "#1600cf";
      artist.style.textDecoration = "none";
    }
  }
}

function handleCongratsClick() {
  const vinylPage = document.getElementById("vinylPage");
  const stickmanApp = document.getElementById("stickmanApp");
  if (vinylPage && stickmanApp) {
    // Stop alle muziek
    [drum, bass, synth, voice].forEach((audio) => {
      audio.pause();
      audio.currentTime = 0;
    });
    drumPlaying = false;
    bassPlaying = false;
    synthPlaying = false;
    voicePlaying = false;
    // Stop playtime interval
    if (playTimeInterval) {
      clearInterval(playTimeInterval);
      playTimeInterval = null;
    }
    // Ga terug naar vinylPage
    stickmanApp.classList.add("hidden");
    vinylPage.classList.remove("hidden");
    markDiplomaAchieved();
    playTimeSeconds = 0;
    updatePlayTimeCounter();
    // Hide congrats message
    const congratsEl = document.getElementById("playTimeCongrats");
    if (congratsEl) congratsEl.style.display = "none";
    // Scroll naar diploma-section
    setTimeout(() => {
      const diplomaSection = document.querySelector(".diploma-section");
      if (diplomaSection) {
        diplomaSection.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  function attachCongratsHandler() {
    const congratsEl = document.getElementById("playTimeCongrats");
    if (congratsEl) {
      congratsEl.onclick = function () {
        if (playTimeSeconds >= PLAYTIME_MAX) {
          handleCongratsClick();
        }
      };
    }
  }
  attachCongratsHandler();
  window.attachCongratsHandler = attachCongratsHandler;
});

function startPlayTimeCounting() {
  if (playTimeInterval || playTimeSeconds >= PLAYTIME_MAX) return;
  playTimeInterval = setInterval(() => {
    if (
      (drumPlaying || bassPlaying || synthPlaying || voicePlaying) &&
      playTimeSeconds < PLAYTIME_MAX
    ) {
      playTimeSeconds++;
      if (playTimeSeconds >= PLAYTIME_MAX) {
        playTimeSeconds = PLAYTIME_MAX;
        clearInterval(playTimeInterval);
        playTimeInterval = null;
      }
      updatePlayTimeCounter();
    }
  }, 1000);
}

function stopPlayTimeCountingIfAllStopped() {
  if (
    !drumPlaying &&
    !bassPlaying &&
    !synthPlaying &&
    !voicePlaying &&
    playTimeInterval
  ) {
    clearInterval(playTimeInterval);
    playTimeInterval = null;
  }
}
// Suppress TensorFlow.js duplicate registration warnings
if (typeof tf !== "undefined") {
  tf.ENV.set("IS_TEST", true);
}

const STATE_LOADING = "loading";
const STATE_RUNNING = "running";
const ALL_STATES = [STATE_LOADING, STATE_RUNNING];

let state = STATE_LOADING;
let $canvas, ctx, video;
let poses = [];
let bodyPose;

let prevLeftAngle = 0;
let prevRightAngle = 0;
let prevLeftLegAngle = 0;
let prevHeadAngle = 0;

let tlLeftArmPulse = null;
let tlLeftLegPulse = null;
let tlRightArmPulse = null;

const LEFT_SMOOTH = 0.35;
const MAX_ANGLE_DELTA = 15;

const bpm = 120;
let beatDuration = (60 / bpm) * 1000;
const DRUM_THRESHOLD = 50;
const BASS_THRESHOLD = 50;
const LEG_THRESHOLD = 30;
const MOVEMENT_DELTA_THRESHOLD = 3;
const LEG_MOVEMENT_DELTA_THRESHOLD = 3;
const HEAD_MOVEMENT_DELTA_THRESHOLD = 10;
const INACTIVITY_DURATION_MS = 2000;
const LEG_INACTIVITY_DURATION_MS = 2000;
const RIGHT_INACTIVITY_DURATION_MS = 2000;
const HEAD_INACTIVITY_DURATION_MS = 2000;
const HEAD_ROTATION_LIMIT = 20;
const HEAD_FALLBACK_VIDEO_WIDTH = 640;

let drumPlaying = false;
let bassPlaying = false;
let synthPlaying = false;
let voicePlaying = false;

let pendingDrumAction = null;
let pendingBassAction = null;
let pendingSynthAction = null;
let pendingVoiceAction = null;

let lastLeftAngleRaw = 0;
let lastRightAngleRaw = 0;
let lastLeftLegAngleRaw = 0;
let lastHeadPosRaw = 0;

let initialStarted = false;
let rightInitialStarted = false;
let legInitialStarted = false;
let headInitialStarted = false;

let lastMovementTime = performance.now();
let lastRightMovementTime = performance.now();
let lastLegMovementTime = performance.now();
let lastHeadMovementTime = performance.now();

let rightArmWasHigh = false;
let bassNeedsReset = false;

// Teachable Machine variables
let tmModel, tmWebcam, tmMaxPredictions;
const TM_MODEL_URL =
  "https://teachablemachine.withgoogle.com/models/9hkJDvr0l/";
let lastLogTime = 0;
const LOG_INTERVAL = 10000; // 10 seconds in milliseconds

const drum = new Audio("audio/bj-syn.mp3");
const bass = new Audio("audio/bj-bass.mp3");
const synth = new Audio("audio/bj-drum.mp3");
const voice = new Audio("audio/bj-voice.mp3");

drum.loop = true;
bass.loop = true;
synth.loop = true;
voice.loop = true;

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

const isStickmanVisible = () => {
  const stickman = document.getElementById("stickmanApp");
  return stickman && !stickman.classList.contains("hidden");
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
      if (val) startPlayTimeCounting();
      if (!val) initialStarted = false;
      stopPlayTimeCountingIfAllStopped();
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
      if (val) startPlayTimeCounting();
      if (!val) rightInitialStarted = false;
      stopPlayTimeCountingIfAllStopped();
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
      if (val) startPlayTimeCounting();
      if (!val) legInitialStarted = false;
      stopPlayTimeCountingIfAllStopped();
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
      if (val) startPlayTimeCounting();
      if (!val) headInitialStarted = false;
      stopPlayTimeCountingIfAllStopped();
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
  setLastTime
) => {
  if (!isStickmanVisible()) return;
  const now = performance.now();
  const delta = currentValue - lastValue;
  setLastValue(currentValue);

  if (
    !initialStarted &&
    currentValue > threshold &&
    Math.abs(delta) > movementDelta &&
    !playing
  ) {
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
          el.style.filter =
            "drop-shadow(0 0 20px rgba(255, 255, 255, 0.8)) drop-shadow(0 0 40px rgba(255, 255, 255, 0.6))";
          const tl = window.gsap.to(el, {
            duration: 0.3,
            onComplete: () => {
              el.style.filter = "none";
              setPulse(null);
            },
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
      if (el) el.style.filter = "none";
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
    (v) => (lastLegMovementTime = v)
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
    Math.abs(delta) > MOVEMENT_DELTA_THRESHOLD &&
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
          el.style.filter =
            "drop-shadow(0 0 20px rgba(255, 255, 255, 0.8)) drop-shadow(0 0 40px rgba(255, 255, 255, 0.6))";
          tlRightArmPulse = window.gsap.to(el, {
            duration: 0.3,
            onComplete: () => {
              el.style.filter = "none";
              tlRightArmPulse = null;
            },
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
      if (el) el.style.filter = "none";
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
    if (voicePlaying) {
      voice.volume = 1;
      const el = document.querySelector(".voice-top-right");
      if (el && !el.dataset.glowing) {
        el.dataset.glowing = "true";
        el.style.filter =
          "drop-shadow(0 0 20px rgba(255, 255, 255, 0.8)) drop-shadow(0 0 40px rgba(255, 255, 255, 0.6))";
        if (window.gsap) {
          window.gsap.to(el, {
            duration: 0.3,
            onComplete: () => {
              el.style.filter = "none";
              delete el.dataset.glowing;
            },
          });
        }
      }
    }
  }

  if (voicePlaying) {
    const elapsed = now - lastHeadMovementTime;
    if (elapsed >= HEAD_INACTIVITY_DURATION_MS) {
      voice.volume = 0;
      scheduleVoice("stop");
      headInitialStarted = false;
      const el = document.querySelector(".voice-top-right");
      if (el) el.style.filter = "none";
    } else {
      const remaining = HEAD_INACTIVITY_DURATION_MS - elapsed;
      const fraction = remaining / HEAD_INACTIVITY_DURATION_MS;
      const volume = fraction > 0.5 ? 1 : fraction / 0.5;
      voice.volume = Math.max(0, Math.min(1, volume));
    }
  }
};

const setState = (value) => {
  state = value;
  document.documentElement.classList.remove(...ALL_STATES);
  document.documentElement.classList.add(state);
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

const initMarquee = () => {
  const container = document.querySelector("#vinylPage .background-text");
  if (!container) return;
  const rows = container.querySelectorAll(".bg-row");
  rows.forEach((row) => {
    row.innerHTML = row.innerHTML + row.innerHTML;
  });

  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    rows.forEach((row, index) => {
      const moveDistance = row.scrollWidth / 2;
      let direction;
      let startX;

      if (index === 0) {
        direction = moveDistance * 0.1;
        startX = -moveDistance * 0.8;
      } else if (index === 1) {
        direction = -moveDistance * 0.1;
        startX = 0;
      } else {
        direction = moveDistance * 0.1;
        startX = -moveDistance * 0.8;
      }

      gsap.fromTo(
        row,
        { x: startX, opacity: 0.8 },
        {
          x: direction,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: "body",
            start: "top top",
            end: "+=600vh",
            scrub: 1.5,
          },
        }
      );
    });
  }
};

const initExperiencesAnimations = () => {
  const ball = document.querySelector(".scroll-ball");
  const section = document.querySelector(".experiences-section");

  if (!ball || !section) return;

  if (window.gsap && window.ScrollTrigger) {
    const sectionWidth = section.offsetWidth - 300;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: "top center",
        end: "bottom center",
        scrub: 1,
        onUpdate: (self) => {
          const progress = self.progress;

          if (progress < 0.33) {
            ball.src = "Img/MTL_logo.png";
            ball.className = "scroll-ball mtl-logo";
          } else if (progress < 0.66) {
            ball.src = "Img/RW_logo.png";
            ball.className = "scroll-ball rw-logo";
          } else {
            ball.src = "Img/TML_logo.png";
            ball.className = "scroll-ball tml-logo";
          }
        },
      },
    });

    tl.to(ball, {
      y: "52rem",
      duration: 0.005,
      ease: "none",
    })
      .to(ball, {
        x: sectionWidth - 50,
        duration: 0.002,
        ease: "none",
      })
      .to(ball, {
        y: "92rem",
        duration: 0.0009,
        ease: "none",
      })
      .to(ball, {
        x: 0,
        duration: 0.0011,
        ease: "none",
      })
      .to(ball, {
        y: "140rem",
        duration: 0.012,
        ease: "none",
      });
  }
};

const openArtistStickman = (artistName) => {
  setAudioForArtist(artistName);
  // Reset playtime counter bij nieuwe ervaring
  playTimeSeconds = 0;
  updatePlayTimeCounter();
  if (playTimeInterval) {
    clearInterval(playTimeInterval);
    playTimeInterval = null;
  }
  // Hide congrats message if present
  const congratsEl = document.getElementById("playTimeCongrats");
  if (congratsEl) congratsEl.style.display = "none";
  const vinylPage = document.getElementById("vinylPage");
  const stickmanApp = document.getElementById("stickmanApp");
  if (!vinylPage || !stickmanApp) return;

  gsap.to(vinylPage, {
    duration: 0.5,
    opacity: 0,
    onComplete: () => {
      vinylPage.classList.add("hidden");
      vinylPage.style.opacity = "";
      stickmanApp.classList.remove("hidden");
      gsap.fromTo(stickmanApp, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    },
  });
};

const initVinylSelector = () => {
  const vinyls = document.querySelectorAll(".vinyl-record");
  const reliveButton = document.querySelector(".relive-button");
  window.selectedExperience = "twenty-one-pilots";

  const experienceToArtist = {
    metallica: "Michael-Jackson",
    "twenty-one-pilots": "Stevie-Wonder",
    tomorrowland: "Queen",
  };

  // Vinyls zijn nu alleen via Teachable Machine te selecteren
  // Manual clicking is disabled

  if (reliveButton) {
    reliveButton.addEventListener("click", () => {
      const artistName = experienceToArtist[window.selectedExperience];
      if (artistName) {
        openArtistStickman(artistName);
      }
    });
  }

  // Zorg dat setActiveVinyl ook selectedExperience aanpast
  window.setActiveVinyl = (experience) => {
    window.selectedExperience = experience;
    vinyls.forEach((vinyl) => {
      if (experience === null) {
        vinyl.classList.remove("active");
      } else if (vinyl.dataset.experience === experience) {
        vinyl.classList.add("active");
      } else {
        vinyl.classList.remove("active");
      }
    });
  };
};

const initPreviewWebcam = async () => {
  const previewVideo = document.getElementById("previewVideo");
  if (previewVideo) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240 },
      });
      previewVideo.srcObject = stream;

      // Initialize Teachable Machine
      await initTeachableMachine();
    } catch (err) {
      console.error("Preview webcam error:", err);
    }
  }
};

const initTeachableMachine = async () => {
  try {
    const modelURL = TM_MODEL_URL + "model.json";
    const metadataURL = TM_MODEL_URL + "metadata.json";

    // Load the model
    tmModel = await tmImage.load(modelURL, metadataURL);
    tmMaxPredictions = tmModel.getTotalClasses();

    console.log("Teachable Machine model loaded successfully");

    // Start prediction loop
    predictFromPreview();
  } catch (err) {
    console.error("Teachable Machine initialization error:", err);
  }
};

const predictFromPreview = async () => {
  const previewVideo = document.getElementById("previewVideo");

  if (previewVideo && tmModel && previewVideo.readyState === 4) {
    try {
      const prediction = await tmModel.predict(previewVideo);

      // Find the highest prediction
      let highestPred = null;
      let highestProb = 0;

      prediction.forEach((pred) => {
        const probability = pred.probability * 100;
        if (probability > highestProb) {
          highestProb = probability;
          highestPred = pred;
        }
      });

      // Only activate if highest prediction is above 90%
      if (highestPred && highestProb > 90) {
        const className = highestPred.className.toLowerCase().trim();

        // Log which class is being detected
        console.log(`Detected: "${className}" at ${highestProb.toFixed(2)}%`);

        // Map class names to vinyl records (using includes for flexible matching)
        if (
          className.includes("metallica") ||
          className.includes("mettalica") ||
          className.includes("metal")
        ) {
          setActiveVinyl("metallica");
        } else if (
          className.includes("rockwerchter") ||
          className.includes("rock-werchter") ||
          className.includes("werchter") ||
          className.includes("rock werchter")
        ) {
          setActiveVinyl("twenty-one-pilots");
        } else if (
          className.includes("tomorrowland") ||
          className.includes("tommorowland") ||
          className.includes("tml")
        ) {
          setActiveVinyl("tomorrowland");
        } else {
          console.log(`Unknown class name: "${className}"`);
          setActiveVinyl(null);
        }
      } else {
        // If no class is above 90%, remove all active states
        setActiveVinyl(null);
      }

      // Log predictions to console every 10 seconds
      const now = performance.now();
      if (now - lastLogTime >= LOG_INTERVAL) {
        console.log("=== All predictions ===");
        prediction.forEach((pred) => {
          console.log(
            `${pred.className}: ${(pred.probability * 100).toFixed(2)}%`
          );
        });
        lastLogTime = now;
      }
    } catch (err) {
      console.error("Prediction error:", err);
    }
  }

  // Continue prediction loop
  requestAnimationFrame(predictFromPreview);
};

// setActiveVinyl is nu onderdeel van initVinylSelector en globally beschikbaar

const showLoadingScreen = () => {
  const setupScreen = document.getElementById("setupScreen");
  if (setupScreen) setupScreen.classList.remove("hidden");
};

const hideLoadingScreen = () => {
  const setupScreen = document.getElementById("setupScreen");
  if (setupScreen) setupScreen.classList.add("hidden");
};

const init = async () => {
  showLoadingScreen();
  $canvas = document.querySelector("#canvas");

  setState(STATE_LOADING);
  requestAnimationFrame(draw);

  bodyPose = await ml5.bodyPose("BlazePose");

  ctx = $canvas.getContext("2d");

  // Zoek de ingebouwde camera (FaceTime/built-in) en gebruik die
  let videoDeviceId = null;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(
      (device) => device.kind === "videoinput"
    );
    // Zoek naar FaceTime of built-in camera
    const builtIn = videoDevices.find(
      (device) =>
        device.label.toLowerCase().includes("facetime") ||
        device.label.toLowerCase().includes("built-in")
    );
    if (builtIn) {
      videoDeviceId = builtIn.deviceId;
    } else if (videoDevices.length > 0) {
      videoDeviceId = videoDevices[0].deviceId;
    }
  } catch (err) {
    console.warn("Kon camera devices niet ophalen:", err);
  }

  let stream;
  try {
    if (videoDeviceId) {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 480,
          deviceId: { exact: videoDeviceId },
        },
      });
    } else {
      // Fallback: gebruik facingMode: "user"
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 480,
          facingMode: "user",
        },
      });
    }
  } catch (err) {
    console.error("Kon video stream niet starten:", err);
    hideLoadingScreen();
    return;
  }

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

  if (window.gsap && window.ScrollTrigger) {
    initMarquee();
    initExperiencesAnimations();
  }

  initVinylSelector();
  initPreviewWebcam();

  const title = document.getElementById("enterStickman");
  if (title) {
    title.addEventListener("mouseenter", () =>
      title.classList.add("active-hover")
    );
    title.addEventListener("mouseleave", () =>
      title.classList.remove("active-hover")
    );
  }

  // Verberg het loading screen als alles klaar is
  hideLoadingScreen();
};

init();
