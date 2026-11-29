// BrainZippy public pages: the only external script on content pages (kept small on purpose).
(function () {
  // Returning players skip the first-run story: Play goes to Monster Island instead of /hello.
  try {
    var s = JSON.parse(localStorage.getItem("bz.v1") || "null");
    if (s && s.profile && s.profile.step === "done") {
      var links = document.querySelectorAll("a[data-play]");
      for (var i = 0; i < links.length; i++) links[i].setAttribute("href", "/map");
    }
  } catch (e) {
    /* storage unavailable: keep /hello */
  }

  // Off-screen animated blocks pause (landing.css .is-off).
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (es) {
      for (var j = 0; j < es.length; j++) es[j].target.classList.toggle("is-off", !es[j].isIntersecting);
    });
    var anim = document.querySelectorAll(".hero, .cta");
    for (var k = 0; k < anim.length; k++) io.observe(anim[k]);
  }

  // Landing hero toy (decorative): tap a critter and it jumps and talks; sparkles; a soft pointer parallax.
  var hero = document.querySelector("[data-hero]");
  if (!hero) return;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var say = hero.querySelector("[data-say]");
  var LINES = { bobbo: "One, two, jump!", zuzu: "Wheee!", gloop: "Boing!", hoot: "Hoo-ray!", rumble: "Big jump!", puff: "Again!" };
  var restart = function (el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };
  var sparkle = function (x, y) {
    if (still) return;
    var r = hero.getBoundingClientRect();
    for (var i = 0; i < 8; i++) {
      var sp = document.createElement("span");
      var a = (i / 8) * 6.28 + Math.random() * 0.5;
      var d = 34 + Math.random() * 30;
      sp.className = "spark";
      sp.style.left = x - r.left + "px";
      sp.style.top = y - r.top + "px";
      sp.style.setProperty("--dx", Math.cos(a) * d + "px");
      sp.style.setProperty("--dy", Math.sin(a) * d + "px");
      hero.appendChild(sp);
      setTimeout(sp.remove.bind(sp), 800);
    }
  };

  hero.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-critter]");
    if (!b) return;
    var r = b.getBoundingClientRect();
    if (say) {
      // the bubble moves over the critter that was tapped; its tail sits 18% in from the left
      say.textContent = LINES[b.getAttribute("data-critter")] || "Yay!";
      var w = say.offsetWidth;
      var max = say.parentNode.offsetWidth - w;
      say.style.left = Math.max(0, Math.min(max, b.offsetLeft + b.offsetWidth / 2 - w * 0.18)) + "px";
      say.style.bottom = "auto";
      say.style.top = Math.max(0, b.offsetTop - say.offsetHeight - 14) + "px";
      restart(say, "is-pop");
    }
    if (still) return;
    b.style.setProperty("--spin", (Math.random() < 0.5 ? -8 : 8) + "deg");
    restart(b, "is-jump");
    sparkle(e.detail ? e.clientX : r.left + r.width / 2, e.detail ? e.clientY : r.top + r.height / 3);
  });
  hero.addEventListener("animationend", function (e) {
    if (e.animationName === "site-jump") e.target.closest("[data-critter]").classList.remove("is-jump");
  });
  var play = hero.querySelector("[data-play]");
  if (play) play.addEventListener("pointerdown", function (e) { sparkle(e.clientX, e.clientY); });

  if (still || !matchMedia("(pointer: fine)").matches) return;
  var raf = 0;
  var mx = 0;
  var my = 0;
  var apply = function () {
    raf = 0;
    hero.style.setProperty("--mx", mx.toFixed(3));
    hero.style.setProperty("--my", my.toFixed(3));
  };
  hero.addEventListener("pointermove", function (e) {
    var r = hero.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    my = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!raf) raf = requestAnimationFrame(apply);
  });
  hero.addEventListener("pointerleave", function () {
    mx = my = 0;
    if (!raf) raf = requestAnimationFrame(apply);
  });
})();
