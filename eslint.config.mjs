// ── LINT ──────────────────────────────────────────────────────────────────────
// No build step and no bundler, so nothing else ever checks these files. Two
// rules earn their place immediately:
//
//   no-undef        — the scripts share one global scope by design, so a typo
//                     in a name is invisible until someone clicks the button
//                     that calls it. This is also what flags a function that
//                     no longer exists after a rename.
//   no-unused-vars  — finds the leftovers: variables computed and dropped, and
//                     handlers nothing references any more.
//
// Run it with `npm run lint`.

import globals from 'globals';

export default [
  {
    files: ['public/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',        // classic scripts, not modules
      globals: {
        ...globals.browser,

        // Cross-file globals. Every entry here is a real declaration in one of
        // the public/*.js files; the list is the project's global surface, so
        // adding to it should feel like a decision rather than a formality.
        DB: 'writable',
        DEFAULT_DATA: 'readonly',
        STORAGE_KEY: 'readonly',
        SCHEMA_VERSION: 'readonly',
        migrate: 'readonly',
        loadData: 'readonly',
        saveData: 'readonly',
        safeUrl: 'readonly',

        // helpers
        uid: 'readonly', clamp: 'readonly', pct: 'readonly', escHtml: 'readonly',
        dateStr: 'readonly', today: 'readonly', todayStr: 'readonly',
        formatDate: 'readonly', logsOn: 'readonly', loggedToday: 'readonly',
        getStreak: 'readonly', getTotalNeetSolved: 'readonly',
        getTotalLearningDone: 'readonly', getProjectsDone: 'readonly',
        getTotalLogsThisWeek: 'readonly', getHomeProfileStats: 'readonly',

        // xp / game layer
        XP_LEVELS: 'readonly', LEVEL_NAMES: 'readonly', GRACE_MAX: 'readonly',
        addXP: 'readonly', calcLevel: 'readonly', xpForNextLevel: 'readonly',
        doneToday: 'readonly', daySnapshot: 'readonly', ensureDayBase: 'readonly',
        dailyQuests: 'readonly', vigil: 'readonly', runes: 'readonly',
        claimQuestBonus: 'readonly', showLevelUpToast: 'readonly',

        // guild
        GuildAPI: 'readonly', LocalGuild: 'readonly', SupabaseGuild: 'readonly',
        guildIsLocal: 'readonly', cfTier: 'readonly', initialsOf: 'readonly',
        tintFor: 'readonly', seededInt: 'readonly', weekStartStr: 'readonly',
        supabaseConfigured: 'readonly', SUPABASE_URL: 'readonly',
        SUPABASE_ANON_KEY: 'readonly',
        sbLoadSession: 'readonly', sbSaveSession: 'readonly',
        sbSessionValid: 'readonly', sbCaptureRedirect: 'readonly',
        sbSendMagicLink: 'readonly', sbSignOut: 'readonly',
        sbSignUp: 'readonly', sbSignIn: 'readonly', sbResetPassword: 'readonly',
        sbOAuth: 'readonly', sbRedirectTarget: 'readonly', sbAuthError: 'readonly',
        sbSettings: 'readonly', sbProviderEnabled: 'readonly', sbAutoConfirms: 'readonly',
        sbStoreSession: 'readonly', sbUserId: 'readonly', sbRest: 'readonly',
        sbRpc: 'readonly', sbAccessToken: 'readonly',

        // cloud sync
        cloudHydrate: 'readonly', cloudQueueSave: 'readonly', cloudPush: 'readonly',
        cloudFlushOnExit: 'readonly', cloudSignOut: 'readonly', cloudCacheKey: 'readonly',
        cloudSetStatus: 'readonly', cloudStatus: 'readonly', cloudShowConflict: 'readonly',
        cloudKeepMine: 'readonly', cloudKeepTheirs: 'readonly', cloudReadCache: 'readonly',
        cloudWriteCache: 'readonly', cloudReplaceDB: 'readonly', cloudDeviceLabel: 'readonly',
        cloudDocIsEmpty: 'readonly', CLOUD_DEBOUNCE_MS: 'readonly', CLOUD_RETRY_MS: 'readonly',

        // auth gate
        authBoot: 'readonly', authShow: 'readonly', authRender: 'readonly',
        authSetMode: 'readonly', authSubmit: 'readonly', authOAuth: 'readonly',
        authMagic: 'readonly', authForgot: 'readonly', authSignOut: 'readonly',
        authEnterApp: 'readonly', authSyncProfile: 'readonly', authNotice: 'readonly',
        authBusy: 'readonly', authEl: 'readonly', authStrength: 'readonly',
        authHideAndStart: 'readonly', startApp: 'readonly',
        authProvidersHtml: 'readonly', AUTH_PROVIDERS: 'readonly',
        authProviderIdentity: 'readonly',

        // github
        ghToken: 'readonly', ghSaveToken: 'readonly', GH_TOKEN_KEY: 'readonly',
        ghSync: 'readonly', ghFetch: 'readonly', ghHeaders: 'readonly',
        ghStatus: 'readonly', ghPushToProfile: 'readonly', ghCommitsToday: 'readonly',
        ghStreakFromEvents: 'readonly', githubRefresh: 'readonly', githubBoot: 'readonly',
        GH_API: 'readonly', GH_CACHE_MS: 'readonly',

        // render + app entry points that cross files
        RENDERS: 'writable', currentTab: 'readonly',
        drawRadar: 'readonly', renderProfile: 'readonly',
        renderHome: 'readonly', renderSkills: 'readonly', renderProjects: 'readonly',
        renderGuild: 'readonly', renderRunes: 'readonly', renderPageBanner: 'readonly',
        renderQuestBoard: 'readonly', renderHearts: 'readonly',
        renderBooks: 'readonly', renderDSA: 'readonly', renderJournal: 'readonly',
        renderLater: 'readonly', renderLearning: 'readonly', renderResearch: 'readonly',
        renderProjectBoard: 'readonly', renderSettings: 'readonly',
        switchTab: 'readonly', openModal: 'readonly', closeModalDirect: 'readonly',
        mVal: 'readonly', applySettings: 'readonly', currentTheme: 'readonly',
        currentPalette: 'readonly', PALETTES_UI: 'readonly',
        exportData: 'readonly', openImportData: 'readonly',
        storageUsedLabel: 'readonly', resetAllData: 'readonly',
        updateProfileWeight: 'readonly', resetProfileWeights: 'readonly',
        toast: 'readonly', guildToast: 'readonly',
      },
    },
    rules: {
      'no-undef': 'error',

      // Only local scope. Every top-level function here is reachable from an
      // onclick attribute, so at file scope "unused" means nothing — checking
      // it would bury the real finds under ~170 false positives.
      'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],

      // The globals list below names declarations that really do live in these
      // files; redeclaring them is the architecture, not a mistake. Still catch
      // a name declared twice within one file.
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-unreachable': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
    },
  },
  {
    // The service worker runs in a different global scope from the page.
    files: ['public/sw.js'],
    languageOptions: {
      globals: { ...globals.serviceworker },
    },
  },
];
