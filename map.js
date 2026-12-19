/* Interactive Bhutan map: districts, flight routes from Paro and road gates */
// Explore Bhutan — interactive map
  (function(){
    var svg = document.getElementById('bhutan-svg');
    if(!svg) return;

    var tooltip = document.getElementById('map-tooltip');
    var tooltipName = document.getElementById('map-tooltip-name');
    var tooltipDesc = document.getElementById('map-tooltip-desc');

    // District data — names match the SVG "title" attributes exactly
    var DISTRICT_DATA = [
      { name: "Ha",               desc: "Remote western valley preserving ancient Bon culture and pristine alpine landscapes." },
      { name: "Samtse",           desc: "Southernmost district bordering India, rich in subtropical wildlife and tea gardens." },
      { name: "Paro",             desc: "Home to Bhutan's only international airport and the revered Tiger's Nest monastery." },
      { name: "Chhukha",          desc: "Gateway district with iconic hydropower dams, dramatic river gorges and Phuentsholing." },
      { name: "Thimphu",          desc: "Capital district nestled in the Wang Chhu valley, home to the Tashichho Dzong." },
      { name: "Gasa",             desc: "Sparsely populated northern district of high-altitude meadows and hot springs." },
      { name: "Punakha",          desc: "Former winter capital, home to Punakha Dzong at the confluence of two rivers." },
      { name: "Dagana",           desc: "Subtropical southern district of lush forests and a hilltop dzong." },
      { name: "Wangdue Phodrang", desc: "Central district known for its dramatic dzong perched above the Punak Tsang Chhu." },
      { name: "Tsirang",          desc: "Small fertile district of terraced farms, citrus groves and warm southern valleys." },
      { name: "Sarpang",          desc: "Southern lowland district with Royal Manas National Park and rich biodiversity." },
      { name: "Trongsa",          desc: "Strategic highland district where Trongsa Dzong commands the east-west highway." },
      { name: "Bumthang",         desc: "Spiritual heartland with ancient temples, buckwheat valleys and apple orchards." },
      { name: "Zhemgang",         desc: "Remote central district of dense forests, wildlife corridors and raven lore." },
      { name: "Lhuentse",         desc: "Northern ancestral homeland of the royal family, above the Kuri Chhu gorge." },
      { name: "Monggar",          desc: "Eastern crossroads town surrounded by steep forested slopes and terraced farmland." },
      { name: "Pemagatshel",      desc: "Serene eastern district of pine forests, rolling hills and vibrant local crafts." },
      { name: "Trashigang",       desc: "Largest eastern district and cultural hub with the iconic Trashigang Dzong." },
      { name: "Samdrup Jongkhar",  desc: "Southeastern gateway district bordering Assam with lowland subtropical forests." },
      { name: "Trashi Yangtse",   desc: "Far-eastern district where the rare black-necked crane winters in Bumdeling valley." }
    ];

    // Match each SVG path to its district data by "title" attribute
    function matchDistricts(){
      var paths = svg.querySelectorAll('.district');
      var byName = {};
      DISTRICT_DATA.forEach(function(d){ byName[d.name] = d; });
      var pairs = [];
      paths.forEach(function(path){
        var d = byName[path.getAttribute('title')];
        if(d) pairs.push([path, d]);
      });
      return pairs;
    }

    // A handful of district labels sit directly under the flight-route
    // arcs and get visually crossed by them — nudge just those away from
    // their district's centroid so the dashed lines stay clear of the text.
    var LABEL_NUDGE = {
      "Paro":              { dx: -8,  dy: -10 },
      "Thimphu":           { dx: 10,  dy: 11 },
      "Punakha":           { dx: -11, dy: -6 },
      "Wangdue Phodrang":  { dx: 0,   dy: 15 },
      "Trongsa":           { dx: 0,   dy: -11 },
      "Bumthang":          { dx: -16, dy: 8 },
      "Sarpang":           { dx: 16,  dy: 9 },
      "Mongar":            { dx: 0,   dy: 13 },
      "Trashigang":        { dx: -16, dy: 7 }
    };

    // Centered text label inside each district shape
    function addMapLabels(pairs){
      var g = document.getElementById('labels-group');
      pairs.forEach(function(pair){
        var pathEl = pair[0], d = pair[1];
        var bb = pathEl.getBBox();
        var nudge = LABEL_NUDGE[d.name];
        var cx = bb.x + bb.width / 2 + (nudge ? nudge.dx : 0);
        var cy = bb.y + bb.height / 2 + (nudge ? nudge.dy : 0);
        var words = d.name.split(' ');
        var txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        txt.setAttribute('class', 'district-label');
        txt.setAttribute('x', cx); txt.setAttribute('y', cy);
        if(words.length === 1){
          txt.textContent = d.name;
        } else {
          var lh = 8, sy = cy - (words.length - 1) * lh / 2;
          words.forEach(function(w, i){
            var ts = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
            ts.setAttribute('x', cx); ts.setAttribute('y', sy + i * lh);
            ts.textContent = w; txt.appendChild(ts);
          });
        }
        g.appendChild(txt);
      });
    }

    function positionTooltip(cx, cy){
      var TW = tooltip.offsetWidth || 240;
      var TH = tooltip.offsetHeight || 80;
      var OFFSET = 18;
      var VW = window.innerWidth;
      var left = Math.max(TW / 2 + 8, Math.min(cx, VW - TW / 2 - 8));
      var top = cy - TH - OFFSET;
      if(top < 8) top = cy + OFFSET;
      tooltip.style.left = left + 'px';
      tooltip.style.top = top + 'px';
    }

    // District interactions — hover only swaps the fill color (.active,
    // handled entirely in CSS via .district:hover/.active); the
    // name+description tooltip no longer opens on hover, only on click/tap,
    // so a visitor has to deliberately ask for the description instead of
    // it popping up on every mouse pass over the map. Clicking the
    // currently-open district again, or clicking anywhere outside the map,
    // closes it.
    function wireMapInteractions(pairs){
      var openPath = null;

      function closeTooltip(){
        if(openPath) openPath.classList.remove('active');
        openPath = null;
        tooltip.classList.remove('visible');
        tooltip.setAttribute('aria-hidden', 'true');
      }

      pairs.forEach(function(pair){
        var pathEl = pair[0], d = pair[1];
        pathEl.addEventListener('click', function(e){
          e.stopPropagation();
          if(openPath === pathEl){ closeTooltip(); return; }
          if(openPath) openPath.classList.remove('active');
          openPath = pathEl;
          pathEl.classList.add('active');
          tooltipName.textContent = d.name;
          tooltipDesc.textContent = d.desc;
          positionTooltip(e.clientX, e.clientY);
          tooltip.classList.add('visible');
          tooltip.setAttribute('aria-hidden', 'false');
        });
      });

      document.addEventListener('click', closeTooltip);
      // The tooltip is positioned at the click point (position:fixed,
      // viewport coordinates) rather than pinned to its district, so it
      // visibly detaches from the map the moment the page scrolls even a
      // little — close it on the very next scroll tick instead of leaving
      // it stranded on screen until another click happens.
      window.addEventListener('scroll', closeTooltip, { passive: true });
    }

    // Domestic flight routes — Paro is Bhutan's only international airport;
    // all domestic flights originate there. Animated in on scroll.
    var FLIGHT_ROUTES = [
      { to: "Bumthang",   code: "BUT", label: "Bathpalathang Airport" },
      { to: "Sarpang",    code: "GLU", label: "Gelephu Airport" },
      { to: "Trashigang", code: "YON", label: "Yonphula Airport" }
    ];

    function districtCentroid(pairs, name){
      var match = null;
      pairs.forEach(function(p){ if(p[1].name === name) match = p[0]; });
      if(!match) return null;
      var bb = match.getBBox();
      return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 };
    }

    // Build the flight paths + plane + airport markers once district shapes exist
    function buildFlightRoutes(pairs){
      var svgNS = 'http://www.w3.org/2000/svg';
      var group = document.getElementById('flight-routes-group');
      var hub = group && districtCentroid(pairs, 'Paro');
      if(!group || !hub) return [];

      var hubMarker = document.createElementNS(svgNS, 'g');
      hubMarker.innerHTML =
        '<circle class="airport-hub-ring" cx="' + hub.x + '" cy="' + hub.y + '" r="3"></circle>' +
        '<circle class="airport-hub-dot" cx="' + hub.x + '" cy="' + hub.y + '" r="2.4"></circle>';
      group.appendChild(hubMarker);

      var routes = [];

      // International arrival — a line drawn in from just outside Bhutan's
      // outline (the empty sky area at the top of the map) landing at
      // Paro, Bhutan's only international airport. Plays first, before
      // the domestic departures below.
      var intlOrigin = { x: hub.x - 28, y: -24 };
      var intlPath = document.createElementNS(svgNS, 'path');
      intlPath.setAttribute('class', 'flight-path intl-flight-path');
      intlPath.setAttribute('d', 'M ' + intlOrigin.x + ',' + intlOrigin.y + ' Q ' + (intlOrigin.x + (hub.x - intlOrigin.x) * 0.5 - 10) + ',' + (intlOrigin.y + (hub.y - intlOrigin.y) * 0.5) + ' ' + hub.x + ',' + hub.y);
      group.appendChild(intlPath);
      var intlLen = intlPath.getTotalLength();
      intlPath.style.strokeDasharray = intlLen;
      intlPath.style.strokeDashoffset = intlLen;

      var intlPlane = document.createElementNS(svgNS, 'path');
      intlPlane.setAttribute('class', 'plane-icon');
      intlPlane.setAttribute('d', 'M -5,-2.6 L 6,0 L -5,2.6 L -2.4,0 Z');
      group.appendChild(intlPlane);

      var intlOriginDot = document.createElementNS(svgNS, 'circle');
      intlOriginDot.setAttribute('class', 'intl-origin-dot');
      intlOriginDot.setAttribute('cx', intlOrigin.x);
      intlOriginDot.setAttribute('cy', intlOrigin.y);
      intlOriginDot.setAttribute('r', 2);
      group.appendChild(intlOriginDot);

      var intlTitle = document.createElementNS(svgNS, 'text');
      intlTitle.setAttribute('class', 'intl-label-title');
      intlTitle.setAttribute('x', intlOrigin.x + 9);
      intlTitle.setAttribute('y', intlOrigin.y + 2);
      intlTitle.textContent = 'International Flights';
      group.appendChild(intlTitle);

      var intlSubtitle = document.createElementNS(svgNS, 'text');
      intlSubtitle.setAttribute('class', 'intl-label-subtitle');
      intlSubtitle.setAttribute('x', intlOrigin.x + 9);
      intlSubtitle.setAttribute('y', intlOrigin.y + 11);
      intlSubtitle.textContent = 'DEL · KTM · BKK · SIN · DAC';
      group.appendChild(intlSubtitle);

      routes.push({
        pathEl: intlPath,
        planeEl: intlPlane,
        len: intlLen,
        startAt: 0,
        endAt: 0.3,
        labelEls: [intlOriginDot, intlTitle, intlSubtitle]
      });

      FLIGHT_ROUTES.forEach(function(r, i){
        var dest = districtCentroid(pairs, r.to);
        if(!dest) return;

        var mx = (hub.x + dest.x) / 2;
        var my = (hub.y + dest.y) / 2;
        var dist = Math.hypot(dest.x - hub.x, dest.y - hub.y);
        var ctrlY = my - dist * 0.22;

        var pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        pathEl.setAttribute('class', 'flight-path');
        pathEl.setAttribute('d', 'M ' + hub.x + ',' + hub.y + ' Q ' + mx + ',' + ctrlY + ' ' + dest.x + ',' + dest.y);
        group.appendChild(pathEl);
        var len = pathEl.getTotalLength();
        pathEl.style.strokeDasharray = len;
        pathEl.style.strokeDashoffset = len;

        var planeEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        planeEl.setAttribute('class', 'plane-icon');
        planeEl.setAttribute('d', 'M -5,-2.6 L 6,0 L -5,2.6 L -2.4,0 Z');
        group.appendChild(planeEl);

        var destMarker = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        destMarker.setAttribute('class', 'airport-marker');
        destMarker.setAttribute('cx', dest.x);
        destMarker.setAttribute('cy', dest.y);
        destMarker.setAttribute('r', 2.6);
        group.appendChild(destMarker);

        var codeEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        codeEl.setAttribute('class', 'airport-code');
        codeEl.setAttribute('x', dest.x);
        codeEl.setAttribute('y', dest.y - 7);
        codeEl.textContent = r.code;
        group.appendChild(codeEl);

        routes.push({
          pathEl: pathEl,
          planeEl: planeEl,
          destMarker: destMarker,
          codeEl: codeEl,
          len: len,
          // Kept within [0,1] even for the last route — endAt must never
          // exceed 1, or that route's flight can never fully land.
          startAt: 0.28 + i * 0.14,
          endAt: 0.70 + i * 0.14
        });
      });
      return routes;
    }

    // Land border gates — where a traveler can enter/exit Bhutan by road,
    // shown as small markers along the southern edge of each district,
    // revealed after the flights have played out.
    var BORDER_GATES = [
      { district: "Chhukha",          title: "Phuentsholing",   subtitle: "(entry/exit) By Road" },
      { district: "Sarpang",          title: "Gelephu",         subtitle: "(entry/exit) By Road" },
      { district: "Samdrup Jongkhar",  title: "Samdrup Jongkhar", subtitle: "(entry/exit) By Road" }
    ];

    function buildBorderGates(pairs){
      var svgNS = 'http://www.w3.org/2000/svg';
      var group = document.getElementById('border-gates-group');
      if(!group) return [];

      var items = [];
      BORDER_GATES.forEach(function(gate){
        var match = null;
        pairs.forEach(function(p){ if(p[1].name === gate.district) match = p[0]; });
        if(!match) return;

        var bb = match.getBBox();
        var x = bb.x + bb.width / 2;
        var iconY = bb.y + bb.height - 8;
        var labelY1 = 432;
        var labelY2 = 443;

        var wrap = document.createElementNS(svgNS, 'g');
        wrap.setAttribute('class', 'border-gate');

        var line = document.createElementNS(svgNS, 'line');
        line.setAttribute('class', 'gate-line');
        line.setAttribute('x1', x); line.setAttribute('y1', iconY + 7);
        line.setAttribute('x2', x); line.setAttribute('y2', labelY1 - 9);
        wrap.appendChild(line);

        var icon = document.createElementNS(svgNS, 'g');
        icon.setAttribute('transform', 'translate(' + x + ',' + iconY + ')');
        icon.innerHTML =
          '<circle class="gate-icon-bg" r="7"></circle>' +
          '<rect class="gate-icon-glyph" x="-4" y="-1.6" width="8" height="2.4" rx="1"></rect>' +
          '<path class="gate-icon-glyph" d="M -2.2,-1.6 L -1.2,-3.2 L 1.6,-3.2 L 2.6,-1.6 Z"></path>' +
          '<circle class="gate-icon-wheel" cx="-2.2" cy="1" r="1"></circle>' +
          '<circle class="gate-icon-wheel" cx="2.2" cy="1" r="1"></circle>';
        wrap.appendChild(icon);

        var title = document.createElementNS(svgNS, 'text');
        title.setAttribute('class', 'gate-title');
        title.setAttribute('x', x); title.setAttribute('y', labelY1);
        title.textContent = gate.title.toUpperCase();
        wrap.appendChild(title);

        var subtitle = document.createElementNS(svgNS, 'text');
        subtitle.setAttribute('class', 'gate-subtitle');
        subtitle.setAttribute('x', x); subtitle.setAttribute('y', labelY2);
        subtitle.textContent = gate.subtitle;
        wrap.appendChild(subtitle);

        group.appendChild(wrap);
        items.push(wrap);
      });
      return items;
    }

    // Draws the flight state for a given 0..1 progress value. Shared by
    // both the pinned-scroll version (desktop) and the timed fallback
    // (mobile, where the section isn't pinned). Border gates fade in once
    // the flights are mostly drawn, telling the "fly in, or cross by
    // road" story in sequence as the user scrolls.
    function makeRenderer(routes, gateEls){
      function clamp01(v){ return Math.max(0, Math.min(1, v)); }
      return function render(current){
        var gateOpacity = current >= 0.85 ? Math.min(1, (current - 0.85) / 0.15) : 0;
        gateEls.forEach(function(g){ g.style.opacity = gateOpacity; });
        routes.forEach(function(r){
          var local = clamp01((current - r.startAt) / (r.endAt - r.startAt));
          r.pathEl.style.strokeDashoffset = r.len * (1 - local);
          if(local <= 0 || local >= 1){
            r.planeEl.style.opacity = 0;
          } else {
            r.planeEl.style.opacity = 1;
            var d = Math.min(r.len, local * r.len);
            var pt = r.pathEl.getPointAtLength(d);
            var pt2 = r.pathEl.getPointAtLength(Math.min(r.len, d + 0.6));
            var angle = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
            r.planeEl.setAttribute('transform', 'translate(' + pt.x + ',' + pt.y + ') rotate(' + angle + ')');
          }
          if(r.destMarker) r.destMarker.style.opacity = local >= 0.94 ? 1 : 0.35;
          if(r.codeEl) r.codeEl.style.opacity = local >= 0.94 ? 1 : 0;
          if(r.labelEls) r.labelEls.forEach(function(el){ el.style.opacity = local >= 0.12 ? 1 : 0; });
        });
      };
    }

    // Desktop: the section is pinned (position:sticky) inside a tall
    // wrapper, so scrolling through that wrapper's extra height keeps the
    // map fixed on screen while driving the flight — the page only moves
    // on to the next section once the animation is fully played out.
    function initPinnedFlight(routes, gateEls){
      var wrapper = document.querySelector('.bhutan-scroll-pin');
      var render = makeRenderer(routes, gateEls);
      function clamp01(v){ return Math.max(0, Math.min(1, v)); }

      var target = 0, current = 0, ticking = false;

      function computeTarget(){
        var rect = wrapper.getBoundingClientRect();
        var vh = window.innerHeight;
        var scrollable = rect.height - vh;
        if(scrollable <= 0){ target = 1; return; }
        target = clamp01(-rect.top / scrollable);
      }

      function smoothStep(){
        current += (target - current) * 0.06;
        if(Math.abs(target - current) < 0.0008){
          current = target;
          render(current);
          ticking = false;
          return;
        }
        render(current);
        requestAnimationFrame(smoothStep);
      }

      function onScrollOrResize(){
        computeTarget();
        if(!ticking){
          ticking = true;
          requestAnimationFrame(smoothStep);
        }
      }

      window.addEventListener('scroll', onScrollOrResize, { passive: true });
      window.addEventListener('resize', onScrollOrResize);
      onScrollOrResize();
    }

    // Mobile: nothing is pinned (too fragile on small/touch screens), so
    // just play the flight once as the section comes into view.
    function initTimedFlight(routes, gateEls){
      var sectionEl = document.getElementById('getting');
      var render = makeRenderer(routes, gateEls);
      function clamp01(v){ return Math.max(0, Math.min(1, v)); }
      function easeInOutQuad(t){ return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; }

      var triggered = false;
      var DURATION = 6000;

      function playFlight(){
        var startTime = null;
        function step(now){
          if(startTime === null) startTime = now;
          var t = clamp01((now - startTime) / DURATION);
          render(easeInOutQuad(t));
          if(t < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }

      function checkTrigger(){
        if(triggered) return;
        var rect = sectionEl.getBoundingClientRect();
        if(rect.top < window.innerHeight * 0.6){
          triggered = true;
          window.removeEventListener('scroll', checkTrigger);
          playFlight();
        }
      }

      window.addEventListener('scroll', checkTrigger, { passive: true });
      checkTrigger();
    }

    function initFlightScroll(routes, gateEls){
      if(!routes.length) return;
      var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if(reduced){
        routes.forEach(function(r){
          r.pathEl.style.strokeDashoffset = 0;
          r.planeEl.style.opacity = 0;
          if(r.destMarker) r.destMarker.style.opacity = 1;
          if(r.codeEl) r.codeEl.style.opacity = 1;
          if(r.labelEls) r.labelEls.forEach(function(el){ el.style.opacity = 1; });
        });
        gateEls.forEach(function(g){ g.style.opacity = 1; });
        return;
      }

      if(window.matchMedia('(min-width:1101px) and (min-height:500px)').matches){
        initPinnedFlight(routes, gateEls);
      } else {
        initTimedFlight(routes, gateEls);
      }
    }

    var assignments = matchDistricts();
    addMapLabels(assignments);
    wireMapInteractions(assignments);
    var flightRoutes = buildFlightRoutes(assignments);
    var borderGates = buildBorderGates(assignments);
    initFlightScroll(flightRoutes, borderGates);
  })();
