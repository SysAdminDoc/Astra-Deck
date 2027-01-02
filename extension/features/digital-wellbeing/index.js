(() => {
    'use strict';

    // extension/features/digital-wellbeing/index.js
    //
    // Monolith peel for Digital Wellbeing. The module owns the active
    // playback timer, break-reminder overlay, daily-cap overlay, Shorts
    // budget overlay, and local day rollover handling; ytkit.js keeps the
    // legacy inline object as a compatibility fallback for the base timer.
    // The dimming before a reminder follows the "Can't Stop" study, where
    // friction that builds up slowly kept its ratings longer than pop-ups.

    const SNOOZE_MS = 5 * 60 * 1000;
    // Seconds before a break or a limit at which the page starts to dim, and in
    // how many steps. Short intervals use their second half.
    const DIM_LEAD = 5 * 60;
    const DIM_STEPS = 5;
    // With Black Screen First, a reminder opens as a plain black screen and
    // its card shows this long after. A 2026 study (arXiv 2604.19424) found
    // the black screen was the cue people most wanted to use. The fade itself
    // is shorter, so the screen sits fully black for a moment.
    const BLACK_HOLD_MS = 2000;
    const HOUR_MS = 60 * 60 * 1000;

    const dateKey = (date) => [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');

    // The local date the week started on, by the locale's first day of the
    // week (Sunday in the US), Monday where the browser can't say.
    function weekKey(now = new Date(), locale = globalThis.YTKitCore?.formatLocale?.() || globalThis.navigator?.language) {
        let firstDay = 1;
        try {
            const info = new Intl.Locale(locale || 'en-US');
            const week = typeof info.getWeekInfo === 'function' ? info.getWeekInfo() : info.weekInfo;
            if (Number.isInteger(week?.firstDay)) firstDay = week.firstDay % 7;
        } catch (_) { /* reason: an unknown locale keeps Monday */ }
        const back = (now.getDay() - firstDay + 7) % 7;
        return dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
    }

    // ── Commitment lock ──
    //
    // The limits as set, and the limits as enforced. With a lock on, a change
    // that makes any of them looser (a higher or no limit, snooze in place of
    // the hard block, a shorter lock, Digital Wellbeing off) waits out the
    // lock, counted from the latest such change. A stricter change applies at
    // once. The record lives in `_dwCapLock`, so the wait survives a reload.
    const whole = (value, max) => {
        const number = Math.floor(Number(value));
        return Number.isFinite(number) ? Math.min(max, Math.max(0, number)) : 0;
    };

    function capRules(settings = {}) {
        return {
            on: settings.digitalWellbeing === true,
            daily: whole(settings.dwDailyCapMin, 1440),
            weekly: whole(settings.dwWeeklyCapMin, 10080),
            hard: settings.dwDailyCapMode === 'hard',
            lockHours: whole(settings.dwCapLockHours, 168)
        };
    }

    const RULE_KEYS = ['on', 'daily', 'weekly', 'hard', 'lockHours'];
    const sameRules = (a, b) => !!a && !!b && RULE_KEYS.every((key) => a[key] === b[key]);
    // 0 is no limit, the loosest of all.
    const tighterLimit = (a, b) => (a === 0 ? b : b === 0 ? a : Math.min(a, b));
    const strictest = (a, b) => ({
        on: a.on || b.on,
        daily: tighterLimit(a.daily, b.daily),
        weekly: tighterLimit(a.weekly, b.weekly),
        hard: a.hard || b.hard,
        lockHours: Math.max(a.lockHours, b.lockHours)
    });
    const readRules = (value) => (value && typeof value === 'object' ? capRules({
        digitalWellbeing: value.on === true,
        dwDailyCapMin: value.daily,
        dwWeeklyCapMin: value.weekly,
        dwDailyCapMode: value.hard === true ? 'hard' : 'snooze',
        dwCapLockHours: value.lockHours
    }) : null);

    // { record, effective, pendingUntil, started }: the record to store, the
    // limits to enforce now, when the waiting change applies (0 for none),
    // and whether that wait began with this call.
    function resolveCapLock(record, requested, now = Date.now()) {
        const committed = readRules(record?.rules);
        // With no lock in force there is nothing to keep.
        const settle = (rules) => ({
            record: rules.on && rules.lockHours > 0 ? { rules } : {},
            effective: rules,
            pendingUntil: 0,
            started: false
        });
        if (!committed || !committed.on || committed.lockHours === 0) return settle(requested);
        const effective = strictest(committed, requested);
        if (sameRules(effective, requested)) return settle(requested);
        const waiting = readRules(record.requested);
        const since = Number(record.since);
        // The same change as before keeps its start. A start in the future
        // means the clock was set back, so the wait starts over.
        const same = sameRules(waiting, requested) && Number.isFinite(since) && since <= now;
        const start = same ? since : now;
        const pendingUntil = start + effective.lockHours * HOUR_MS;
        if (now >= pendingUntil) return settle(requested);
        return {
            record: { rules: effective, requested, since: start },
            effective,
            pendingUntil,
            started: !same
        };
    }

    function createDigitalWellbeingFeature(deps = {}) {
        const {
            appState = { settings: {} },
            StorageManager = { get: (_key, fallbackValue) => fallbackValue, set() {} },
            settingsManager = { save() {} },
            DebugManager = { log() {} },
            injectStyle = () => ({ remove() {} }),
            // In a private window, or wherever Astra can't tell, watch time
            // stays in this tab's memory (docs/privacy-policy.md).
            keepLedgersInMemory = () => (globalThis.YTKitCore?.privateContextState?.() ?? 'unknown') !== 'regular',
            showToast = () => {},
            t = (_key, fallback) => fallback
        } = deps;

        // Chrome's i18n has no plurals, so a count picks between a key pair
        // (key + 'One' / key + 'Other'), the same way ytkit.js's tCount does.
        const tCount = (count, key, one, other) => (
            Math.abs(Number(count)) === 1 ? t(key + 'One', one) : t(key + 'Other', other)
        );

        return {
            id: 'digitalWellbeing',
            name: t('feature_digitalWellbeing_name', 'Digital Wellbeing'),
            description: t('feature_digitalWellbeing_desc', 'Reminds you to take breaks while you watch, and tells you when you\'ve reached your limit for the day.'),
            group: 'Advanced',
            icon: 'clock',
            _timer: null,
            _overlay: null,
            // Entry focus, the Tab trap and Escape were all here; only the
            // restore was missing. Dismissing a break reminder mid-video left
            // focus on <body>, so the reader lost their place on the watch page
            // and the next Tab started again from the top of YouTube.
            _overlayReturnFocus: null,
            _overlayKeyHandler: null,
            _sessionStart: 0,
            // v4.47.0 NF34: track the day key across tick calls so we can
            // detect midnight / DST boundaries and reset _sessionStart.
            // Without this, after midnight `today.seconds` flips to 0
            // (because _loadToday returns a fresh bucket) but _sessionStart
            // still holds yesterday's value, so `sessionElapsed` goes
            // negative and the "take a break" reminder never fires for the
            // rest of the day.
            _lastTodayKey: null,
            _capDismissKey: 'ytkit_dw_cap_dismissed_date',

            _dim: null,

            _todayKey() {
                return dateKey(new Date());
            },

            _weekKey() {
                return weekKey(new Date());
            },

            // The limits in force now, and when a looser change waiting on
            // the lock applies (0 for none). _syncCapLock keeps them current.
            _capRules: null,
            _capPendingUntil: 0,
            _rules() {
                return this._capRules || capRules(appState.settings);
            },

            // Digital Wellbeing switched off while the lock still holds keeps
            // running until the lock lets go. Read by the runtime's lifecycle.
            holdsOn(settings = appState.settings) {
                return resolveCapLock(settings?._dwCapLock, capRules(settings || {})).effective.on === true;
            },

            _formatWhen(time) {
                const options = { weekday: 'short', hour: 'numeric', minute: '2-digit' };
                try {
                    return new Intl.DateTimeFormat(globalThis.YTKitCore?.formatLocale?.(), options).format(new Date(time));
                } catch (_) {
                    return new Intl.DateTimeFormat('en-US', options).format(new Date(time));
                }
            },

            _syncCapLock() {
                const stored = appState.settings._dwCapLock;
                const result = resolveCapLock(stored, capRules(appState.settings));
                // The hold on a switched-off Digital Wellbeing just ended. The
                // runtime stops the feature on its next pass; until then it
                // stands still.
                if (this._capRules?.on === true && !result.effective.on && appState.settings.digitalWellbeing !== true) {
                    this._holdEnded = true;
                    this._clearOverlay();
                    this._setDim(0);
                }
                this._capRules = result.effective;
                this._capPendingUntil = result.pendingUntil;
                if (JSON.stringify(result.record) !== JSON.stringify(stored || {})) {
                    appState.settings._dwCapLock = result.record;
                    try { settingsManager.save(appState.settings); } catch (e) {
                        DebugManager.log('DigitalWellbeing', `lock save failed: ${e.message}`);
                    }
                }
                if (result.started) {
                    showToast(t('dwCapLockPendingTpl', 'Your limits are locked. This change takes effect {time}.')
                        .replace('{time}', () => this._formatWhen(result.pendingUntil)), '#f59e0b', { duration: 6 });
                }
            },

            _formatMinutes(value) {
                return new Intl.NumberFormat(globalThis.YTKitCore?.formatLocale?.()).format(Math.max(0, Math.floor(value)));
            },

            _isShortsRoute() {
                return /^\/shorts(?:\/|$)/.test(String(globalThis.location?.pathname || ''));
            },

            _getCapDismissDate() {
                return StorageManager.get(this._capDismissKey, '') || '';
            },

            _setCapDismissDate(value = '') {
                StorageManager.set(this._capDismissKey, value);
            },

            // Seconds this tab has counted but not yet merged into the shared
            // total. Two tabs each writing an absolute total meant the last
            // writer won and the daily cap undercounted every parallel session.
            _pendingSeconds: 0,
            // The two ledgers as this tab keeps them when they stay out of
            // storage. They start from the saved totals, so a limit still
            // counts what the regular window watched, and never go back.
            _memoryLedgers: {},
            _ledger(key) {
                if (!keepLedgersInMemory()) return appState.settings[key];
                if (!(key in this._memoryLedgers)) this._memoryLedgers[key] = appState.settings[key];
                return this._memoryLedgers[key];
            },
            // The settings as this tab counts them, for the settings panel's
            // "Shorts today" card: in a private window the stored total is
            // behind the one kept in memory.
            ledgerSettings() {
                if (!keepLedgersInMemory()) return appState.settings;
                return { ...appState.settings, shortsWatchTimeToday: this._ledger('shortsWatchTimeToday') };
            },
            _persistedToday() {
                const raw = this._ledger('dwWatchTimeToday') || { date: '', seconds: 0 };
                const today = this._todayKey();
                if (raw.date !== today) return { date: today, seconds: 0 };
                const persisted = { date: today, seconds: raw.seconds || 0 };
                if (raw.snoozeUntil > 0) persisted.snoozeUntil = raw.snoozeUntil;
                return persisted;
            },
            _loadToday() {
                const persisted = this._persistedToday();
                return { date: persisted.date, seconds: persisted.seconds + this._pendingSeconds };
            },
            // The week's total. A week with no entry yet starts from today's,
            // which is 0 on the first day of a week and right on an update.
            _persistedWeek() {
                const raw = this._ledger('dwWatchTimeWeek') || {};
                const week = this._weekKey();
                if (raw.week !== week) return { week, seconds: this._persistedToday().seconds };
                return { week, seconds: whole(raw.seconds, Number.MAX_SAFE_INTEGER) };
            },
            _loadWeek() {
                const persisted = this._persistedWeek();
                return { week: persisted.week, seconds: persisted.seconds + this._pendingSeconds };
            },
            // Milliseconds left of the daily limit's snooze. More than a whole
            // snooze means the clock was set back, so it counts as over.
            _capSnoozeLeft() {
                const left = (this._persistedToday().snoozeUntil || 0) - Date.now();
                return left > 0 && left <= SNOOZE_MS ? left : 0;
            },
            _snoozeCap() {
                this._mergeToday(Date.now() + SNOOZE_MS);
            },
            _flushToday() {
                if (this._pendingSeconds) this._mergeToday();
            },
            _mergeToday(snoozeUntil = this._persistedToday().snoozeUntil) {
                // Read again first, so another tab's seconds survive.
                const week = this._loadWeek();
                const merged = this._loadToday();
                if (snoozeUntil) merged.snoozeUntil = snoozeUntil;
                this._pendingSeconds = 0;
                // Saved together with the day's total, by _saveToday.
                if (keepLedgersInMemory()) this._memoryLedgers.dwWatchTimeWeek = week;
                else appState.settings.dwWatchTimeWeek = week;
                this._saveToday(merged);
            },

            // Shorts watch time is tracked separately from the all-video
            // ledger so a user can budget the high-churn Shorts route without
            // changing the existing daily cap semantics.
            _pendingShortsSeconds: 0,
            _persistedShortsToday() {
                const raw = this._ledger('shortsWatchTimeToday') || {};
                const today = this._todayKey();
                if (raw.date !== today) return { date: today, seconds: 0, snoozeUntil: 0 };
                const normalize = (value) => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
                return {
                    date: today,
                    seconds: normalize(Number(raw.seconds)),
                    snoozeUntil: normalize(Number(raw.snoozeUntil))
                };
            },
            _loadShortsToday() {
                const persisted = this._persistedShortsToday();
                return { ...persisted, seconds: persisted.seconds + this._pendingShortsSeconds };
            },
            _flushShortsToday() {
                if (!this._pendingShortsSeconds) return;
                const merged = this._loadShortsToday();
                this._pendingShortsSeconds = 0;
                this._saveShortsToday(merged);
            },

            _saveShortsToday(state) {
                this._saveToday(state, 'shortsWatchTimeToday');
            },

            _setShortsSnooze(until = 0) {
                const merged = this._loadShortsToday();
                this._pendingShortsSeconds = 0;
                const snoozeValue = Number(until);
                this._saveShortsToday({
                    ...merged,
                    snoozeUntil: Number.isFinite(snoozeValue) ? Math.max(0, snoozeValue) : 0
                });
            },

            _blackTimer: null,

            _clearOverlay() {
                clearTimeout(this._blackTimer);
                this._blackTimer = null;
                if (this._overlayKeyHandler) {
                    document.removeEventListener('keydown', this._overlayKeyHandler, true);
                    this._overlayKeyHandler = null;
                }
                const overlayHadFocus = this._overlay?.contains?.(document.activeElement);
                this._overlay?.remove();
                this._overlay = null;
                const returnTo = this._overlayReturnFocus;
                this._overlayReturnFocus = null;
                // Only pull focus back if the overlay was holding it, and only
                // to a node still in the document: a route change can clear the
                // overlay long after the trigger has gone.
                if (overlayHadFocus && returnTo?.isConnected) {
                    try { returnTo.focus({ preventScroll: true }); } catch (_) { /* reason: focus restore is best effort */ }
                }
            },

            // false keeps a locked prompt up when the page can't be left.
            _goHome() {
                const target = globalThis.location;
                if (!target || typeof target.assign !== 'function') return false;
                try {
                    target.assign('/');
                    return true;
                } catch (_) { return false; }
            },

            _capBlocks() {
                return this._rules().hard;
            },

            _isLockedCap() {
                return this._overlay?.dataset?.kind === 'cap' && this._overlay.dataset.locked === 'true';
            },

            // `total` is the day's watch time, or the week's for the weekly limit.
            _showDailyCapOverlay(total, cap, todayKey, weekly = false) {
                const minutes = this._formatMinutes(total.seconds / 60);
                const shared = weekly ? {
                    title: t('dwWeeklyLimitTitle', 'Weekly Limit Reached'),
                    badge: t('dwWeeklyLimitBadgeTpl', '{minutes} Min This Week').replace('{minutes}', () => minutes)
                } : {
                    title: t('dwDailyLimitTitle', 'Daily Limit Reached'),
                    badge: t('dwDailyLimitBadgeTpl', '{minutes} Min Today').replace('{minutes}', () => minutes)
                };
                // A looser change waiting on the lock says when it applies.
                const pendingHint = this._capPendingUntil > Date.now()
                    ? t('dwCapLockPendingHintTpl', 'Your change to these limits takes effect {time}.')
                        .replace('{time}', () => this._formatWhen(this._capPendingUntil))
                    : '';
                // Hard mode has no dismissal or snooze to remember, so nothing
                // from earlier in the day (or from snooze mode) lets it go.
                if (this._capBlocks()) {
                    const limitMinutes = this._formatMinutes(cap / 60);
                    this._showOverlay('cap', {
                        ...shared,
                        locked: true,
                        message: (weekly
                            ? t('dwWeeklyLimitBlockMessage', 'You have reached your {limit}-minute limit for this week. Videos stay paused until your next week starts.')
                            : t('dwDailyLimitBlockMessage', 'You have reached your {limit}-minute limit for today. Videos stay paused until your next local midnight.'))
                            .replace('{limit}', () => limitMinutes),
                        hint: pendingHint || (weekly
                            ? t('dwWeeklyLimitHardHint', 'This hard block resets when your next week starts.')
                            : t('dwShortsHardBlockHint', 'This hard block resets at your next local midnight.')),
                        buttonText: t('dwDailyLimitLeaveButton', 'Leave This Video'),
                        onAction: () => this._goHome()
                    });
                    return;
                }
                this._showOverlay('cap', {
                    ...shared,
                    message: (weekly
                        ? tCount(Math.floor(total.seconds / 60), 'dwWeeklyLimitMessageTpl',
                            'You have watched {minutes} minute this week. Take the rest of the day off, or come back tomorrow.',
                            'You have watched {minutes} minutes this week. Take the rest of the day off, or come back tomorrow.')
                        : tCount(Math.floor(total.seconds / 60), 'dwDailyLimitMessageTpl',
                            'You have watched {minutes} minute today. Take the rest of the day off, or come back tomorrow with a fresh reset.',
                            'You have watched {minutes} minutes today. Take the rest of the day off, or come back tomorrow with a fresh reset.'))
                        .replace('{minutes}', () => minutes),
                    hint: pendingHint || t('dwDailyLimitHint', 'Dismissing this reminder will keep it quiet until your next local day starts.'),
                    buttonText: t('dwDailyLimitDismissButton', 'Dismiss Until Tomorrow'),
                    onDismiss: () => this._setCapDismissDate(todayKey),
                    onSnooze: () => this._snoozeCap()
                });
            },

            _showShortsLimitOverlay(shortsToday, shortsLimit) {
                if (!shortsToday || shortsLimit <= 0 || shortsToday.seconds < shortsLimit
                    || shortsToday.snoozeUntil > Date.now() || this._overlay) return false;
                const snoozable = appState.settings.shortsDailyLimitMode === 'snooze';
                const minutes = this._formatMinutes(shortsToday.seconds / 60);
                const limitMinutes = this._formatMinutes(shortsLimit / 60);
                const leaveShorts = () => this._goHome();
                this._showOverlay('shorts-limit', {
                    title: t('dwShortsLimitTitle', 'Shorts Limit Reached'),
                    eyebrow: t('dwShortsLimitEyebrow', 'Shorts Guard'),
                    badge: t('dwShortsBadgeTpl', '{minutes} Min Shorts').replace('{minutes}', () => minutes),
                    locked: !snoozable,
                    message: snoozable
                        ? tCount(Math.floor(shortsToday.seconds / 60), 'dwShortsSnoozeMessage',
                            'You have watched {minutes} minute of Shorts today. Take a break, or snooze the guard for five more minutes.',
                            'You have watched {minutes} minutes of Shorts today. Take a break, or snooze the guard for five more minutes.')
                            .replace('{minutes}', () => minutes)
                        : t('dwShortsHardBlockMessage', 'You have reached your {limit}-minute Shorts budget for today. Leave Shorts to continue watching other YouTube videos.').replace('{limit}', limitMinutes),
                    hint: snoozable
                        ? t('dwShortsLimitResetHint', 'The Shorts budget resets at your next local midnight.')
                        : t('dwShortsHardBlockHint', 'This hard block resets at your next local midnight.'),
                    buttonText: snoozable
                        ? t('dwShortsSnoozeButton', 'Snooze 5 Minutes')
                        : t('dwShortsLeaveButton', 'Leave Shorts'),
                    resumeAfterDismiss: snoozable,
                    onAction: snoozable
                        ? () => this._setShortsSnooze(Date.now() + SNOOZE_MS)
                        : leaveShorts
                });
                return true;
            },

            _saveToday(state, key = 'dwWatchTimeToday') {
                // Kept off appState.settings entirely, or the next save of any
                // setting would carry it to storage anyway.
                const inMemory = keepLedgersInMemory();
                if (inMemory) this._memoryLedgers[key] = state;
                else appState.settings[key] = state;
                if (key === 'shortsWatchTimeToday') {
                    globalThis.YTKitCore?.refreshShortsLedgerPresentation?.(
                        globalThis.document,
                        inMemory ? { ...appState.settings, shortsWatchTimeToday: state } : appState.settings,
                        t
                    );
                }
                if (inMemory) return;
                if (typeof settingsManager !== 'undefined' && settingsManager.save) {
                    try { settingsManager.save(appState.settings); } catch (e) {
                        DebugManager.log('DigitalWellbeing', `save failed: ${e.message}`);
                    }
                }
            },

            _activeVideo() {
                if (this._isShortsRoute()) {
                    return document.querySelector('ytd-reel-video-renderer[is-active] video')
                        || document.querySelector('#shorts-player video')
                        || document.querySelector('video.html5-main-video')
                        || document.querySelector('video');
                }
                return document.querySelector('video.html5-main-video')
                    || document.querySelector('#movie_player video')
                    || document.querySelector('video');
            },

            _showOverlay(kind, options = {}) {
                this._clearOverlay();
                const video = this._activeVideo();
                const locked = options.locked === true;
                const wasPlaying = !!video && !video.paused;
                let resumeAfterDismiss = kind === 'break' && wasPlaying
                    || (options.resumeAfterDismiss === true && wasPlaying);
                if (wasPlaying) video.pause();
                const titleText = options.title || (kind === 'break' ? 'Take a Break' : 'Daily Limit Reached');
                const messageText = options.message || '';
                const badgeText = options.badge || (kind === 'break' ? 'Break Reminder' : 'Daily Watch Limit');
                const eyebrowText = options.eyebrow || t('feature_digitalWellbeing_name', 'Digital Wellbeing');
                const buttonText = options.buttonText || (kind === 'break' ? 'Resume Video' : 'Dismiss Until Tomorrow');
                const hintText = options.hint || (kind === 'break'
                    ? 'Playback is paused until you are ready to continue.'
                    : 'This reminder will stay quiet until your next local day starts.');
                const o = document.createElement('dialog');
                o.className = 'ytkit-wellbeing-overlay';
                o.dataset.kind = kind;
                o.dataset.locked = locked ? 'true' : 'false';
                const blackFirst = appState.settings.dwBlackScreenFirst === true;
                if (blackFirst) o.dataset.phase = 'black';

                const card = document.createElement('div');
                card.className = 'ytkit-wellbeing-card';
                card.dataset.kind = kind;

                const topRow = document.createElement('div');
                topRow.className = 'ytkit-wellbeing-topline';
                const eyebrow = document.createElement('span');
                eyebrow.className = 'ytkit-wellbeing-eyebrow';
                eyebrow.textContent = eyebrowText;
                const badge = document.createElement('span');
                badge.className = 'ytkit-wellbeing-badge';
                badge.textContent = badgeText;
                topRow.append(eyebrow, badge);

                const iconWrap = document.createElement('div');
                iconWrap.className = 'ytkit-wellbeing-icon-wrap';
                const icon = document.createElement('div');
                icon.className = 'ytkit-wellbeing-icon';
                icon.textContent = kind === 'break' ? '☕' : '⏰';
                icon.setAttribute('aria-hidden', 'true');
                iconWrap.appendChild(icon);

                const title = document.createElement('h2');
                title.className = 'ytkit-wellbeing-title';
                title.id = `ytkit-wellbeing-title-${kind}`;
                title.textContent = titleText;

                const body = document.createElement('p');
                body.className = 'ytkit-wellbeing-msg';
                body.id = `ytkit-wellbeing-msg-${kind}`;
                body.textContent = messageText;

                const hint = document.createElement('p');
                hint.className = 'ytkit-wellbeing-hint';
                hint.textContent = hintText;

                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'ytkit-wellbeing-btn';
                button.textContent = buttonText;

                o.setAttribute('aria-labelledby', title.id);
                o.setAttribute('aria-describedby', body.id);
                const actions = document.createElement('div');
                actions.className = 'ytkit-wellbeing-actions';
                actions.append(button);
                card.append(topRow, iconWrap, title, body, hint, actions);
                o.appendChild(card);
                const previouslyFocused = document.activeElement;
                // Duck-typed rather than `instanceof HTMLElement`: this module
                // is exercised in a DOM harness that has no such global, and what
                // matters here is only whether the node can take focus back.
                this._overlayReturnFocus = typeof previouslyFocused?.focus === 'function' ? previouslyFocused : null;
                document.body.appendChild(o);
                this._overlay = o;

                const dismissOverlay = (after = options.onDismiss) => {
                    this._clearOverlay();
                    if (resumeAfterDismiss && video && video.paused) {
                        try {
                            const playPromise = video.play();
                            playPromise?.catch((error) => {
                                DebugManager.log('DigitalWellbeing', `Resume failed: ${error?.message || 'playback was blocked'}`);
                            });
                        } catch (error) {
                            DebugManager.log('DigitalWellbeing', `Resume failed: ${error?.message || 'playback was blocked'}`);
                        }
                    }
                    after?.();
                };
                if (options.onSnooze) {
                    const snooze = document.createElement('button');
                    snooze.type = 'button';
                    snooze.className = 'ytkit-wellbeing-btn ytkit-wellbeing-btn--quiet';
                    snooze.textContent = t('dwShortsSnoozeButton', 'Snooze 5 Minutes');
                    snooze.addEventListener('click', () => {
                        resumeAfterDismiss = wasPlaying;
                        dismissOverlay(options.onSnooze);
                    });
                    actions.append(snooze);
                }

                const runAction = () => {
                    const result = typeof options.onAction === 'function' ? options.onAction() : undefined;
                    if (result !== false) dismissOverlay();
                };

                // A locked prompt answers only to its own button. A cancelled
                // keydown is what stops Escape reaching the browser's close
                // request, and it keeps page shortcuts from running behind it.
                if (locked) {
                    this._overlayKeyHandler = (event) => {
                        if (event.key === 'Tab') return;
                        if ((event.key === 'Enter' || event.key === ' ') && o.contains(event.target)) return;
                        event.preventDefault();
                        event.stopPropagation?.();
                    };
                    document.addEventListener('keydown', this._overlayKeyHandler, true);
                }
                o.addEventListener('cancel', (event) => {
                    event.preventDefault();
                    if (!locked) dismissOverlay();
                });
                // Chrome won't let a page refuse a close request it made without
                // a user gesture, so a dialog can still close here.
                o.addEventListener('close', () => {
                    if (this._overlay !== o) return;
                    if (locked) o.showModal();
                    else dismissOverlay();
                });
                button.addEventListener('click', runAction);
                // A drag that began inside and ended out here lands on the dialog too.
                let pressedHere = false;
                o.addEventListener('pointerdown', (event) => { pressedHere = event.target === o; });
                o.addEventListener('click', (event) => {
                    if (!locked && pressedHere && event.target === o) dismissOverlay();
                });
                o.showModal();
                const focusButton = () => button.focus({ preventScroll: true });
                if (!blackFirst) {
                    requestAnimationFrame(focusButton);
                    return;
                }
                // The card stays hidden, and out of the Tab order, until the
                // black moment is over.
                this._blackTimer = setTimeout(() => {
                    this._blackTimer = null;
                    if (this._overlay !== o) return;
                    o.dataset.phase = 'card';
                    focusButton();
                }, BLACK_HOLD_MS);
            },

            _holdEnded: false,

            _tick() {
                this._syncCapLock();
                if (this._holdEnded && appState.settings.digitalWellbeing !== true) return;
                this._holdEnded = false;
                this._count();
                this._setDim(this._dimStep());
            },

            // How far into the run-up to the nearest break or limit this is,
            // from 0 (nowhere near) to DIM_STEPS. Only while something plays.
            _dimStep() {
                if (appState.settings.dwDimPage !== true || this._overlay || document.hidden) return 0;
                const video = this._activeVideo();
                if (!video || video.paused) return 0;
                const step = (left, whole) => {
                    const lead = Math.min(DIM_LEAD, whole / 2);
                    if (left >= lead) return 0;
                    return Math.min(DIM_STEPS, 1 + Math.floor((lead - left) / lead * DIM_STEPS));
                };
                const seconds = (key) => (parseInt(appState.settings[key]) || 0) * 60;
                // Snoozed, the run-up is to the end of the snooze.
                const near = (limit, watched, snoozeLeft) => {
                    if (limit <= 0) return 0;
                    return snoozeLeft > 0 ? step(snoozeLeft / 1000, SNOOZE_MS / 1000) : step(limit - watched, limit);
                };
                const watched = this._loadToday().seconds;
                const steps = [near(seconds('dwBreakIntervalMin'), watched - this._sessionStart, 0)];
                const capBlocks = this._capBlocks();
                if (capBlocks || this._getCapDismissDate() !== this._todayKey()) {
                    const rules = this._rules();
                    const snoozeLeft = capBlocks ? 0 : this._capSnoozeLeft();
                    steps.push(near(rules.daily * 60, watched, snoozeLeft));
                    if (rules.weekly > 0) steps.push(near(rules.weekly * 60, this._loadWeek().seconds, snoozeLeft));
                }
                if (this._isShortsRoute()) {
                    const shorts = this._loadShortsToday();
                    steps.push(near(seconds('shortsDailyLimitMin'), shorts.seconds, shorts.snoozeUntil - Date.now()));
                }
                return Math.max(...steps);
            },

            // Back to 0 first, so the page fades up, and gone a tick later.
            _setDim(step) {
                const next = step || (this._dim ? 0 : null);
                if (next === this._dim) return;
                this._dim = next;
                const root = document.documentElement;
                if (next === null) root?.removeAttribute('data-ytkit-wind-down');
                else root?.setAttribute('data-ytkit-wind-down', String(next));
            },

            _count() {
                const shortsActive = this._isShortsRoute();
                if (!shortsActive) {
                    this._flushShortsToday();
                    if (this._overlay?.dataset?.kind === 'shorts-limit') this._clearOverlay();
                }
                const video = this._activeVideo();
                if (!video || document.hidden) return;
                // v4.47.0 NF34: midnight / DST boundary detection. When
                // the local day key changes between two ticks we must
                // reset _sessionStart so the next break-reminder window
                // is anchored to the new day's accumulator. Without
                // this, sessionElapsed = today.seconds - _sessionStart
                // becomes negative across midnight, suppressing every
                // break reminder for the rest of the day.
                const currentTodayKey = this._todayKey();
                if (this._lastTodayKey && this._lastTodayKey !== currentTodayKey) {
                    DebugManager.log('DigitalWellbeing',
                        `Day rolled over (${this._lastTodayKey} -> ${currentTodayKey}); resetting session baseline.`);
                    this._sessionStart = 0;
                    this._pendingSeconds = 0;
                    this._pendingShortsSeconds = 0;
                    const kind = this._overlay?.dataset?.kind;
                    if (kind === 'shorts-limit' || kind === 'cap') this._clearOverlay();
                }
                this._lastTodayKey = currentTodayKey;
                // Blocked for the day: whatever plays next, a new video
                // included, stops here. Back in snooze mode the snoozable
                // prompt takes over on the next tick.
                if (this._isLockedCap()) {
                    if (!this._capBlocks()) {
                        this._clearOverlay();
                    } else {
                        if (!video.paused) video.pause();
                        return;
                    }
                }
                if (shortsActive
                    && this._overlay?.dataset?.kind === 'shorts-limit'
                    && this._overlay.dataset.locked === 'true') {
                    if (!video.paused) video.pause();
                    return;
                }
                const shortsLimit = (parseInt(appState.settings.shortsDailyLimitMin) || 0) * 60;
                if (video.paused) {
                    if (shortsActive && this._showShortsLimitOverlay(this._loadShortsToday(), shortsLimit)) return;
                    return;
                }
                this._pendingSeconds += 1;
                if (shortsActive) this._pendingShortsSeconds += 1;
                const today = this._loadToday();
                const shortsToday = shortsActive ? this._loadShortsToday() : null;
                // Batch storage writes to every 30 counted seconds.
                if (this._pendingSeconds >= 30) this._flushToday();
                if (this._pendingShortsSeconds >= 30) this._flushShortsToday();
                // NF34: use `??` so today.seconds === 0 (first tick of a
                // new day) correctly initializes _sessionStart instead of
                // letting the OR fall through to the next tick.
                if (!this._sessionStart) this._sessionStart = today.seconds ?? 0;
                const sessionElapsed = today.seconds - this._sessionStart;
                const breakEvery = (parseInt(appState.settings.dwBreakIntervalMin) || 0) * 60;
                const rules = this._rules();
                const dailyCap = rules.daily * 60;
                const weeklyCap = rules.weekly * 60;
                const todayKey = this._todayKey();
                const capDismissedDate = this._getCapDismissDate();
                const capDue = !this._overlay
                    && (this._capBlocks() || (capDismissedDate !== todayKey && !this._capSnoozeLeft()));
                if (capDue && dailyCap > 0 && today.seconds >= dailyCap) {
                    this._showDailyCapOverlay(today, dailyCap, todayKey);
                    return;
                }
                if (capDue && weeklyCap > 0) {
                    const week = this._loadWeek();
                    if (week.seconds >= weeklyCap) {
                        this._showDailyCapOverlay(week, weeklyCap, todayKey, true);
                        return;
                    }
                }
                if (shortsActive && this._showShortsLimitOverlay(shortsToday, shortsLimit)) return;
                if (breakEvery > 0 && sessionElapsed >= breakEvery && !this._overlay) {
                    this._sessionStart = today.seconds;
                    const minutes = this._formatMinutes(breakEvery / 60);
                    this._showOverlay('break', {
                        title: t('dwBreakTitle', 'Take a Break'),
                        badge: t('dwBreakBadgeTpl', '{minutes} Min Session').replace('{minutes}', () => minutes),
                        message: tCount(Math.floor(breakEvery / 60), 'dwBreakMessageTpl',
                            'You have been watching for {minutes} minute. Rest your eyes, stretch, or look away from the screen for a moment before continuing.',
                            'You have been watching for {minutes} minutes. Rest your eyes, stretch, or look away from the screen for a moment before continuing.')
                            .replace('{minutes}', () => minutes),
                        hint: t('dwBreakHint', 'Playback is paused until you choose to resume.'),
                        buttonText: t('dwBreakResumeButton', 'Resume Video')
                    });
                }
            },

            init() {
                this._styleEl = injectStyle(`
                    .ytkit-wellbeing-overlay {
                        position: fixed; inset: 0;
                        width: auto; height: auto; max-width: none; max-height: none;
                        margin: 0; border: 0; color: inherit;
                        padding: max(24px, env(safe-area-inset-top, 0px)) max(18px, env(safe-area-inset-right, 0px)) max(24px, env(safe-area-inset-bottom, 0px)) max(18px, env(safe-area-inset-left, 0px));
                        background:
                            radial-gradient(circle at top, rgba(99,102,241,0.12), transparent 28%),
                            rgba(8, 11, 16, 0.86);
                        display: flex; align-items: center; justify-content: center;
                        overscroll-behavior: contain;
                        animation: ytkit-wb-fade 220ms ease-out;
                    }
                    .ytkit-wellbeing-overlay::backdrop { background: transparent; }
                    @keyframes ytkit-wb-fade { from { opacity: 0; } to { opacity: 1; } }
                    /* Black Screen First: black behind the card the whole time,
                       so the page never shows through again before it closes. */
                    .ytkit-wellbeing-overlay[data-phase] { background: #000; }
                    .ytkit-wellbeing-overlay[data-phase="black"] { animation: ytkit-wb-black 1500ms ease-in; }
                    .ytkit-wellbeing-overlay[data-phase="black"] .ytkit-wellbeing-card { visibility: hidden; }
                    /* The overlay keeps its black, so only the card fades in. Going
                       back to the overlay's own fade would restart it at 0 opacity. */
                    .ytkit-wellbeing-overlay[data-phase="card"] { animation: none; }
                    .ytkit-wellbeing-overlay[data-phase="card"] .ytkit-wellbeing-card { animation: ytkit-wb-fade 220ms ease-out; }
                    @keyframes ytkit-wb-black { from { background-color: rgba(0,0,0,0); } to { background-color: #000; } }
                    .ytkit-wellbeing-card {
                        width: min(480px, calc(100vw - 24px));
                        display: grid;
                        gap: 14px;
                        padding: 22px 22px 20px;
                        border-radius: 12px;
                        border: 1px solid rgba(137, 180, 250, 0.2);
                        background:
                            radial-gradient(circle at top right, rgba(137,180,250,0.16), transparent 36%),
                            linear-gradient(180deg, rgba(23,30,42,0.98), rgba(10,14,21,0.98));
                        color: #e2e8f0;
                        box-shadow: 0 26px 64px rgba(0,0,0,0.46);
                        text-align: left;
                    }
                    .ytkit-wellbeing-card[data-kind="cap"] {
                        border-color: rgba(251,191,36,0.24);
                        background:
                            radial-gradient(circle at top right, rgba(251,191,36,0.16), transparent 38%),
                            linear-gradient(180deg, rgba(30,24,16,0.98), rgba(15,11,8,0.98));
                    }
                    .ytkit-wellbeing-card[data-kind="shorts-limit"] {
                        border-color: rgba(167,139,250,0.3);
                        background:
                            radial-gradient(circle at top right, rgba(167,139,250,0.18), transparent 38%),
                            linear-gradient(180deg, rgba(27,22,45,0.98), rgba(12,10,23,0.98));
                    }
                    .ytkit-wellbeing-topline {
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        gap: 10px;
                        flex-wrap: wrap;
                    }
                    .ytkit-wellbeing-eyebrow,
                    .ytkit-wellbeing-badge {
                        display: inline-flex;
                        align-items: center;
                        min-height: 26px;
                        padding: 0 10px;
                        border-radius: 10px;
                        border: 1px solid rgba(255,255,255,0.08);
                        background: rgba(255,255,255,0.05);
                        font-size: 10px;
                        font-weight: 800;
                        letter-spacing: 0.08em;
                        text-transform: uppercase;
                        white-space: nowrap;
                    }
                    .ytkit-wellbeing-eyebrow {
                        color: rgba(226,232,240,0.72);
                    }
                    .ytkit-wellbeing-badge {
                        color: rgba(255,255,255,0.92);
                    }
                    .ytkit-wellbeing-icon-wrap {
                        display: grid;
                        place-items: center;
                        width: 64px;
                        height: 64px;
                        border-radius: 12px;
                        border: 1px solid rgba(255,255,255,0.08);
                        background:
                            linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02)),
                            rgba(255,255,255,0.03);
                    }
                    .ytkit-wellbeing-icon { font-size: 34px; line-height: 1; }
                    .ytkit-wellbeing-title {
                        margin: 0;
                        color: rgba(248,250,252,0.96);
                        font: 700 27px/1.12 'Roboto', system-ui, sans-serif;
                        letter-spacing: 0;
                        text-wrap: balance;
                    }
                    .ytkit-wellbeing-msg {
                        margin: 0;
                        font-size: 15px;
                        line-height: 1.65;
                        color: rgba(226,232,240,0.74);
                        text-wrap: pretty;
                    }
                    .ytkit-wellbeing-hint {
                        margin: -4px 0 0;
                        /* 0.48 measured 4.20:1 on this card's own dark ground,
                           under the AA floor for body text. 0.62 clears it at
                           6.17:1 and still reads as the quietest line here. */
                        color: rgba(226,232,240,0.62);
                        font-size: 12px;
                        line-height: 1.55;
                        text-wrap: pretty;
                    }
                    .ytkit-wellbeing-actions {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 10px;
                    }
                    .ytkit-wellbeing-btn {
                        appearance: none;
                        -webkit-appearance: none;
                        justify-self: start;
                        min-height: 42px;
                        padding: 0 18px;
                        border-radius: 10px;
                        border: 1px solid rgba(137,180,250,0.18);
                        background: linear-gradient(135deg, #89b4fa, #b4befe);
                        color: #141a26;
                        font: 700 14px 'Roboto', system-ui, sans-serif;
                        letter-spacing: 0.01em;
                        cursor: pointer;
                        touch-action: manipulation;
                        transition: transform 120ms ease, box-shadow 160ms ease, filter 160ms ease;
                    }
                    .ytkit-wellbeing-card[data-kind="cap"] .ytkit-wellbeing-btn {
                        border-color: rgba(251,191,36,0.18);
                        background: linear-gradient(135deg, #fbbf24, #fde68a);
                        color: #1f140f;
                    }
                    .ytkit-wellbeing-card[data-kind] .ytkit-wellbeing-btn--quiet {
                        border-color: rgba(255,255,255,0.18);
                        background: rgba(255,255,255,0.08);
                        color: #f8fafc;
                    }
                    .ytkit-wellbeing-btn:hover {
                        transform: translateY(-1px);
                        filter: brightness(1.03);
                    }
                    @media (max-width: 560px) {
                        .ytkit-wellbeing-card {
                            padding: 18px 18px 16px;
                            border-radius: 12px;
                        }
                        .ytkit-wellbeing-title {
                            font-size: 24px;
                        }
                        .ytkit-wellbeing-btn {
                            width: 100%;
                            justify-self: stretch;
                            justify-content: center;
                        }
                    }
                    /* The run-up to a reminder. The video and the thumbnails
                       carry it; the page itself stops at a fifth, where
                       YouTube's grey text is still 4.6:1 in both themes. */
                    html[data-ytkit-wind-down] { --ytkit-wind-down: 0; }
                    html[data-ytkit-wind-down="1"] { --ytkit-wind-down: 1; }
                    html[data-ytkit-wind-down="2"] { --ytkit-wind-down: 2; }
                    html[data-ytkit-wind-down="3"] { --ytkit-wind-down: 3; }
                    html[data-ytkit-wind-down="4"] { --ytkit-wind-down: 4; }
                    html[data-ytkit-wind-down="5"] { --ytkit-wind-down: 5; }
                    html[data-ytkit-wind-down] body::after,
                    html[data-ytkit-wind-down] .html5-video-player::before {
                        content: ''; position: fixed; inset: 0; z-index: 2147480000;
                        pointer-events: none; forced-color-adjust: none;
                        background: rgba(0,0,0,calc(var(--ytkit-wind-down) * 0.04));
                        transition: background-color 800ms linear;
                    }
                    html[data-ytkit-wind-down] .html5-video-player::before {
                        position: absolute; z-index: 11;
                        background: rgba(0,0,0,calc(var(--ytkit-wind-down) * 0.12));
                    }
                    html[data-ytkit-wind-down] :is(yt-image, yt-thumbnail-view-model, ytd-thumbnail) img {
                        opacity: calc(1 - var(--ytkit-wind-down) * 0.1);
                        transition: opacity 800ms linear;
                    }
                    @media (forced-colors: active), (prefers-contrast: more) {
                        html[data-ytkit-wind-down] body::after { display: none; }
                    }
                    @media (prefers-reduced-motion: reduce) {
                        /* Straight to black, then the card, with no fade. */
                        .ytkit-wellbeing-overlay,
                        .ytkit-wellbeing-overlay[data-phase="black"],
                        .ytkit-wellbeing-overlay[data-phase="card"] .ytkit-wellbeing-card { animation: none; }
                        .ytkit-wellbeing-btn { transition: none; }
                        .ytkit-wellbeing-btn:hover { transform: none; }
                    }
                `, this.id, true);
                this._syncCapLock();
                this._timer = setInterval(() => this._tick(), 1000);
                // A closed or backgrounded tab used to drop up to 29 counted
                // seconds. pagehide is the last reliable moment to merge them.
                this._flushHandler = () => {
                    this._flushToday();
                    this._flushShortsToday();
                };
                this._visibilityHandler = () => {
                    if (document.visibilityState === 'hidden') this._flushHandler();
                };
                window.addEventListener('pagehide', this._flushHandler);
                document.addEventListener('visibilitychange', this._visibilityHandler);
            },
            destroy() {
                if (this._timer) clearInterval(this._timer);
                this._timer = null;
                if (this._dim !== null) document.documentElement?.removeAttribute('data-ytkit-wind-down');
                this._dim = null;
                // Flush any counted but unsaved watch time
                this._flushToday();
                this._flushShortsToday();
                if (this._flushHandler) {
                    window.removeEventListener('pagehide', this._flushHandler);
                    this._flushHandler = null;
                }
                if (this._visibilityHandler) {
                    document.removeEventListener('visibilitychange', this._visibilityHandler);
                    this._visibilityHandler = null;
                }
                if (this._overlayKeyHandler) {
                    document.removeEventListener('keydown', this._overlayKeyHandler, true);
                    this._overlayKeyHandler = null;
                }
                clearTimeout(this._blackTimer);
                this._blackTimer = null;
                this._overlay?.remove(); this._overlay = null;
                this._overlayReturnFocus = null;
                this._styleEl?.remove(); this._styleEl = null;
                this._sessionStart = 0;
                this._pendingSeconds = 0;
                this._pendingShortsSeconds = 0;
                this._lastTodayKey = null;
                this._capRules = null;
                this._capPendingUntil = 0;
                this._holdEnded = false;
            }
        };
    }

    // The daily limit's Hard block / Snooze choice, a sub-setting the
    // feature reads on every tick.
    function createDailyCapModeSetting({ t = (_key, fallback) => fallback } = {}) {
        return {
            id: 'dwDailyCapMode',
            name: t('feature_dwDailyCapMode_name', 'Daily Limit Action'),
            description: t('feature_dwDailyCapMode_desc', 'Choose whether reaching the daily limit blocks videos until midnight or lets you snooze or dismiss it.'),
            group: 'Advanced',
            icon: 'shield',
            isSubFeature: true,
            parentId: 'digitalWellbeing',
            type: 'select',
            options: [
                { value: 'hard', label: t('shortsDailyLimitMode_hard', 'Hard block') },
                { value: 'snooze', label: t('dwDailyCapMode_snooze', 'Snooze or dismiss') }
            ],
            init() {},
            destroy() {}
        };
    }

    // A weekly limit beside the daily one, and the lock on both. Sliders under
    // the parent, read on every tick.
    function createCapLockSettings({ t = (_key, fallback) => fallback } = {}) {
        const minutes = (value) => (Number(value) > 0
            ? t('rangeMinutesTpl', '{count} min').replace('{count}', String(value))
            : t('toggleStateOff', 'Off'));
        return [
            {
                id: 'dwWeeklyCapMin',
                name: t('feature_dwWeeklyCapMin_name', 'Weekly Watch Limit'),
                description: t('feature_dwWeeklyCapMin_desc', 'How many minutes a week you want to watch, or 0 for no weekly limit. It works like the daily limit and uses the same action. Weeks start on Sunday or Monday, the way your browser\'s language has it.'),
                group: 'Advanced',
                icon: 'timer',
                isSubFeature: true,
                parentId: 'digitalWellbeing',
                type: 'range',
                min: 0,
                max: 3000,
                step: 30,
                formatValue: minutes,
                init() {},
                destroy() {}
            },
            {
                id: 'dwCapLockHours',
                name: t('feature_dwCapLockHours_name', 'Lock My Limits'),
                description: t('feature_dwCapLockHours_desc', 'Makes a looser change to your daily or weekly limit wait this many hours before it applies. That covers a higher limit or none, Snooze in place of Hard block, a shorter lock and turning Digital Wellbeing off. A stricter change applies right away.'),
                group: 'Advanced',
                icon: 'shield-check',
                isSubFeature: true,
                parentId: 'digitalWellbeing',
                type: 'range',
                min: 0,
                max: 168,
                step: 1,
                formatValue: (value) => (Number(value) > 0
                    ? t('rangeHoursTpl', '{count} hr').replace('{count}', String(value))
                    : t('toggleStateOff', 'Off')),
                init() {},
                destroy() {}
            }
        ];
    }

    // Black Screen First, a switch under the parent read when a reminder opens.
    function createBlackScreenSetting({ t = (_key, fallback) => fallback } = {}) {
        return {
            id: 'dwBlackScreenFirst',
            name: t('feature_dwBlackScreenFirst_name', 'Black Screen Before a Reminder'),
            description: t('feature_dwBlackScreenFirst_desc', 'Fades the screen to black for two seconds before a break or limit reminder shows its text. With Reduced Motion on, it cuts to black without the fade.'),
            group: 'Advanced',
            icon: 'moon',
            isSubFeature: true,
            parentId: 'digitalWellbeing',
            init() {},
            destroy() {}
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.digitalWellbeing = Object.freeze({
        createDigitalWellbeingFeature,
        createDailyCapModeSetting,
        createCapLockSettings,
        createBlackScreenSetting
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            createDigitalWellbeingFeature,
            createDailyCapModeSetting,
            createCapLockSettings,
            createBlackScreenSetting,
            resolveCapLock,
            capRules,
            weekKey
        };
    }
})();
