(() => {
  if (!/[?&]phone\b/.test(location.search)) return;

  const steeringKey = 'tekhyat.mobile-steering';
  const scaleKey = 'tekhyat.mobile-ui-scale';
  const zoomKey = 'tekhyat.mobile-camera-zoom';
  const clampZoom = (value) => Math.max(0, Math.min(12, Number(value) || 0));
  const readPreference = (key, allowed, fallback) => {
    try {
      const value = localStorage.getItem(key);
      return allowed.includes(value) ? value : fallback;
    } catch (error) {
      console.error(`Could not read ${key}.`, error);
      return fallback;
    }
  };
  const savePreference = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.error(`Could not save ${key}.`, error);
    }
  };
  const readZoom = () => {
    try {
      return clampZoom(localStorage.getItem(zoomKey) ?? 6);
    } catch (error) {
      console.error('Could not read mobile camera zoom.', error);
      return 6;
    }
  };

  let steeringMode = readPreference(steeringKey, ['wheel', 'arrows'], 'wheel');
  let uiScale = readPreference(scaleKey, ['compact', 'normal', 'large'], 'normal');
  let cameraZoom = readZoom();
  const heldCodes = new Set();
  const pointerIds = new Map();
  const arrowButtons = new Set();

  const dispatchKey = (type, code) => {
    document.dispatchEvent(new KeyboardEvent(type, {
      bubbles: true,
      code,
      key: code === 'KeyX' ? 'x' : code,
    }));
  };
  const press = (code) => {
    if (heldCodes.has(code)) return;
    heldCodes.add(code);
    dispatchKey('keydown', code);
  };
  const release = (code) => {
    if (!heldCodes.delete(code)) return;
    dispatchKey('keyup', code);
  };
  const releaseAll = () => {
    for (const code of heldCodes) dispatchKey('keyup', code);
    heldCodes.clear();
    for (const pointers of pointerIds.values()) pointers.clear();
    for (const arrow of arrowButtons) arrow.classList.remove('in');
    document.querySelector('#touch .mobile-hazard')?.classList.remove('in');
  };

  function updateSettings() {
    const touch = document.querySelector('#touch');
    touch?.classList.toggle('steering-arrows', steeringMode === 'arrows');
    document.querySelector('#ui')?.setAttribute('data-mobile-ui-scale', uiScale);

    for (const button of document.querySelectorAll('[data-mobile-steering]')) {
      const selected = button.dataset.mobileSteering === steeringMode;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-checked', String(selected));
    }
    for (const button of document.querySelectorAll('button[data-mobile-ui-scale]')) {
      const selected = button.dataset.mobileUiScale === uiScale;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-checked', String(selected));
    }
  }

  function createSettingRow(ar, label, description, className) {
    const row = document.createElement('div');
    row.className = `setrow ${className}`;
    row.setAttribute('role', 'group');
    const heading = document.createElement('div');
    const arabic = document.createElement('b');
    arabic.lang = 'ar';
    arabic.dir = 'rtl';
    arabic.textContent = ar;
    const french = document.createElement('small');
    french.textContent = label;
    heading.append(arabic, french);
    row.append(heading);
    const help = document.createElement('p');
    help.dir = 'auto';
    help.textContent = description;
    row.append(help);
    return row;
  }

  function mountSettings() {
    const rows = document.querySelector('#sets .setrows');
    if (!rows || rows.dataset.mobileSettings === 'ready') return;
    rows.dataset.mobileSettings = 'ready';

    const steering = createSettingRow('المقود', 'Direction', 'Choisis comment tourner.', 'mobile-steering-setting');
    steering.setAttribute('aria-label', 'Commandes de direction');
    const steeringOptions = document.createElement('div');
    steeringOptions.className = 'chips';
    steeringOptions.setAttribute('role', 'radiogroup');
    for (const [mode, label] of [['wheel', 'Volant · مقود'], ['arrows', 'Flèches · أسهم']]) {
      const option = document.createElement('button');
      option.type = 'button';
      option.dataset.mobileSteering = mode;
      option.setAttribute('role', 'radio');
      option.textContent = label;
      option.addEventListener('click', () => {
        steeringMode = mode;
        savePreference(steeringKey, mode);
        updateSettings();
      });
      steeringOptions.append(option);
    }
    steering.insertBefore(steeringOptions, steering.lastElementChild);
    rows.append(steering);

    const sizing = createSettingRow('حجم الواجهة', 'Taille de l’interface', 'Ajuste les éléments à ton écran.', 'mobile-ui-setting');
    sizing.setAttribute('aria-label', 'Taille de l’interface');
    const sizeOptions = document.createElement('div');
    sizeOptions.className = 'chips';
    sizeOptions.setAttribute('role', 'radiogroup');
    for (const [scale, label] of [['compact', 'Compacte'], ['normal', 'Normale'], ['large', 'Grande']]) {
      const option = document.createElement('button');
      option.type = 'button';
      option.dataset.mobileUiScale = scale;
      option.setAttribute('role', 'radio');
      option.textContent = label;
      option.addEventListener('click', () => {
        uiScale = scale;
        savePreference(scaleKey, scale);
        updateSettings();
      });
      sizeOptions.append(option);
    }
    sizing.insertBefore(sizeOptions, sizing.lastElementChild);
    rows.append(sizing);

    const zoom = createSettingRow('الكاميرا', 'Zoom caméra', 'Plus à droite = vue plus large.', 'mobile-camera-setting');
    zoom.setAttribute('aria-label', 'Zoom caméra');
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '0';
    range.max = '12';
    range.step = '1';
    range.value = String(cameraZoom);
    range.setAttribute('aria-label', 'Élargir la vue de la caméra');
    const value = document.createElement('output');
    value.textContent = `${cameraZoom}°`;
    range.addEventListener('input', () => {
      cameraZoom = clampZoom(range.value);
      value.textContent = `${cameraZoom}°`;
      savePreference(zoomKey, String(cameraZoom));
    });
    const zoomControls = document.createElement('div');
    zoomControls.className = 'mobile-camera-controls';
    zoomControls.append(range, value);
    zoom.insertBefore(zoomControls, zoom.lastElementChild);
    rows.append(zoom);
    updateSettings();
  }

  function mountControls() {
    const touch = document.querySelector('#touch');
    if (touch && touch.dataset.mobileControls !== 'ready') {
      touch.dataset.mobileControls = 'ready';

      const hazard = document.createElement('button');
      hazard.className = 'mobile-hazard';
      hazard.type = 'button';
      hazard.setAttribute('aria-label', 'Feux de détresse');
      hazard.innerHTML = '<span aria-hidden="true">⚠</span><small>Détresse</small>';
      hazard.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        hazard.setPointerCapture(event.pointerId);
        press('KeyX');
        hazard.classList.toggle('on');
        hazard.classList.add('in');
      });
      const releaseHazard = () => {
        release('KeyX');
        hazard.classList.remove('in');
      };
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        hazard.addEventListener(name, releaseHazard);
      }

      const arrows = document.createElement('div');
      arrows.className = 'mobile-steering-arrows';
      for (const [code, label] of [['ArrowLeft', '◀'], ['ArrowRight', '▶']]) {
        const arrow = document.createElement('button');
        arrow.type = 'button';
        arrow.className = 'mobile-steering-arrow';
        arrow.textContent = label;
        arrow.setAttribute('aria-label', code === 'ArrowLeft' ? 'Tourner à gauche' : 'Tourner à droite');
        const pointers = new Set();
        pointerIds.set(code, pointers);
        arrowButtons.add(arrow);
        arrow.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          arrow.setPointerCapture(event.pointerId);
          pointers.add(event.pointerId);
          press(code);
          arrow.classList.add('in');
        });
        const releaseArrow = (event) => {
          if (event.pointerId !== undefined && !pointers.delete(event.pointerId)) return;
          if (!pointers.size) release(code);
          arrow.classList.toggle('in', pointers.size > 0);
        };
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          arrow.addEventListener(name, releaseArrow);
        }
        arrows.append(arrow);
      }

      touch.append(hazard, arrows);
      updateSettings();
    }

    mountSettings();
  }

  function installCameraZoom() {
    const runtime = window.__tekhyat;
    if (!runtime?.ready) {
      console.error('Mobile camera adjustment is unavailable.');
      return;
    }
    runtime.ready.then(() => {
      const game = runtime.game;
      if (!game?.chase || !game.camera) {
        throw new Error('The game camera is not ready.');
      }
      if (game.chase.mobileZoomInstalled) return;
      const update = game.chase.update.bind(game.chase);
      game.chase.update = (...args) => {
        update(...args);
        if (game.state === 'driving') {
          game.camera.fov = Math.min(95, game.camera.fov + cameraZoom);
          game.camera.updateProjectionMatrix();
        }
      };
      game.chase.mobileZoomInstalled = true;
    }).catch((error) => console.error('Could not adjust mobile camera zoom.', error));
  }

  mountControls();
  new MutationObserver(mountControls).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('DOMContentLoaded', installCameraZoom, { once: true });
})();
