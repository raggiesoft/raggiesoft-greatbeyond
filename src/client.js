/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: src/client.js
 * Property: https://greatbeyond.raggiesoft.com (The Great Beyond — Grand Concourse Zero)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The progressive-enhancement browser script for `greatbeyond.raggiesoft.com`.
 *   Every concourse timetable row, sanctuary district card, book link, and
 *   Stationmaster's Ledger entry renders 100% as static HTML5 first so search
 *   engines and screen readers work without JavaScript. When loaded, this file
 *   wires up three accessible controls:
 *     1. Daylight / Auto / Starlight Lantern palette toggle (`data-lamp-mode`).
 *     2. Interactive Split-Flap Concourse Board corridor filter (`All Corridors`,
 *        `Inbound Arrivals`, `District Departures`) + manual `"Cycle Board"`
 *        status rotation (strictly `autoplay: false`!).
 *     3. Sanctuary District & Eternal Pursuits category filter pills on `/districts`.
 * ============================================================================
 */
(function () {
  'use strict';

  /* Key used in browser storage to remember the reader's preferred lantern mode. */
  var LAMP_STORAGE_KEY = 'rs_greatbeyond_lamp_mode';

  /**
   * Reads `'light'`, `'dark'`, or `'auto'` safely even when browser storage is restricted.
   */
  function getSavedLampMode() {
    try {
      var saved = window.localStorage.getItem(LAMP_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch (err) {
      /* Fall back cleanly to OS color-scheme detection. */
    }
    return 'auto';
  }

  /**
   * Updates `<html data-lamp-mode="...">` and syncs `aria-pressed` on header buttons.
   */
  function setLampMode(mode) {
    var normalized = mode === 'light' || mode === 'dark' ? mode : 'auto';
    document.documentElement.setAttribute('data-lamp-mode', normalized);

    try {
      if (normalized === 'auto') {
        window.localStorage.removeItem(LAMP_STORAGE_KEY);
      } else {
        window.localStorage.setItem(LAMP_STORAGE_KEY, normalized);
      }
    } catch (err) {
      /* Ignore storage restrictions in private windows. */
    }

    var buttons = document.querySelectorAll('[data-lamp-btn]');
    for (var i = 0; i < buttons.length; i++) {
      var isMatch = buttons[i].getAttribute('data-lamp-btn') === normalized;
      buttons[i].setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    }
  }

  /**
   * Initializes the Daylight / Auto / Starlight lantern buttons in the header.
   */
  function initLampSwitcher() {
    setLampMode(getSavedLampMode());
    var buttons = document.querySelectorAll('[data-lamp-btn]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function (ev) {
        var nextMode = ev.currentTarget.getAttribute('data-lamp-btn') || 'auto';
        setLampMode(nextMode);
      });
    }
  }

  /**
   * Wires up the interactive Split-Flap Concourse Board on `/` and `/transit`.
   * Notice `autoplay` is strictly false: statuses only rotate when the visitor
   * explicitly clicks a filter pill or the `"Update Split-Flap Status"` button!
   */
  function initSplitFlapBoard() {
    var rows = document.querySelectorAll('[data-board-row]');
    var filterBtns = document.querySelectorAll('[data-board-filter]');
    var cycleBtn = document.getElementById('btn-cycle-board');
    var liveNote = document.getElementById('board-live-status');

    if (!rows.length) {
      return;
    }

    var activeDirection = 'all';
    var statusCycleIndex = 0;
    var statusSets = [
      ['LEVEL BOARDING', 'KNEELING AT CURB', 'COCOA READY', 'CLEAR GANGWAY', 'ON SCHEDULE', 'OPEN OBSERVATION'],
      ['PAIN-FREE ARRIVAL', 'DOORS OPEN', 'DEPARTING SOON', 'SMOOTH HARBOR', 'QUIET SHELL', 'SCENIC LOOP']
    ];

    function applyBoardFilter() {
      var shown = 0;
      for (var i = 0; i < rows.length; i++) {
        var rowDir = rows[i].getAttribute('data-board-row');
        var visible = activeDirection === 'all' || rowDir === activeDirection;
        rows[i].classList.toggle('hidden', !visible);
        if (visible) {
          shown++;
        }
      }
      if (liveNote) {
        liveNote.textContent =
          'Showing ' + shown + ' concourse ' + (shown === 1 ? 'line' : 'lines') + ' — all fares paid in full.';
      }
    }

    for (var j = 0; j < filterBtns.length; j++) {
      filterBtns[j].addEventListener('click', function (ev) {
        var target = ev.currentTarget.getAttribute('data-board-filter') || 'all';
        activeDirection = target;
        for (var k = 0; k < filterBtns.length; k++) {
          filterBtns[k].setAttribute(
            'aria-pressed',
            filterBtns[k].getAttribute('data-board-filter') === target ? 'true' : 'false'
          );
        }
        applyBoardFilter();
      });
    }

    if (cycleBtn) {
      cycleBtn.addEventListener('click', function () {
        statusCycleIndex = (statusCycleIndex + 1) % statusSets.length;
        var currentLabels = statusSets[statusCycleIndex];
        var cells = document.querySelectorAll('[data-flap-status]');
        for (var m = 0; m < cells.length; m++) {
          cells[m].textContent = currentLabels[m % currentLabels.length];
        }
        if (liveNote) {
          liveNote.textContent = 'Split-flap board updated by The Timekeeper — every platform clear and step-free.';
        }
      });
    }
  }

  /**
   * Wires up instant category filtering across Sanctuary Districts & Eternal Pursuits on `/districts`.
   */
  function initDistrictFilter() {
    var cards = document.querySelectorAll('[data-district-card]');
    var pills = document.querySelectorAll('[data-district-filter]');
    var status = document.getElementById('district-filter-status');

    if (!cards.length || !pills.length) {
      return;
    }

    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener('click', function (ev) {
        var cat = ev.currentTarget.getAttribute('data-district-filter') || 'all';
        for (var p = 0; p < pills.length; p++) {
          pills[p].setAttribute(
            'aria-pressed',
            pills[p].getAttribute('data-district-filter') === cat ? 'true' : 'false'
          );
        }
        var count = 0;
        for (var c = 0; c < cards.length; c++) {
          var tags = cards[c].getAttribute('data-district-card') || '';
          var match = cat === 'all' || tags.indexOf(cat) !== -1;
          cards[c].classList.toggle('hidden', !match);
          if (match) {
            count++;
          }
        }
        if (status) {
          status.textContent = 'Showing ' + count + ' sanctuary ' + (count === 1 ? 'destination' : 'destinations') + '.';
        }
      });
    }
  }

  initLampSwitcher();
  initSplitFlapBoard();
  initDistrictFilter();
})();
