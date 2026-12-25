// Add a language by extending LOCALES, LOCALE_META, and DICTS.
// Every catalog must satisfy Dict, so a missing string fails typecheck.

export const LOCALES = ["en", "cs"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_META: Record<Locale, { htmlLang: string; nativeName: string; intl: string }> = {
  en: { htmlLang: "en", nativeName: "English", intl: "en-US" },
  cs: { htmlLang: "cs", nativeName: "Čeština", intl: "cs-CZ" },
};

type BotCopy = { name: string; role: string; brief: string };

type ShopCopy = {
  name: string;
  description: string;
  title: string;
  placeholder: string;
  add: string;
  empty: string;
  remove: string;
};

type HabitCopy = {
  name: string;
  description: string;
  title: string;
  lead: string;
  placeholder: string;
  add: string;
  remove: string;
  days: [string, string, string, string, string, string, string];
};

type FocusCopy = {
  name: string;
  description: string;
  title: string;
  start: string;
  pause: string;
  reset: string;
};

export type Dict = {
  brand: string;
  nav: {
    main: string;
    chat: string;
    bots: string;
    apps: string;
    pocket: string;
    settings: string;
    voice: string;
    reminders: string;
  };
  notice: { back: string; close: string };
  defaults: { note: string; customRole: string; agentRole: string };
  chat: {
    team: string;
    list: string;
    new: string;
    empty: string;
    delete: string;
    deleteChat: string;
    closeList: string;
    freeHere: string;
    free: string;
    tagline: string;
    thinking: string;
    message: string;
    stop: string;
    send: string;
    yesterday: string;
    model: string;
    modelSwitch: string;
    searchPlaceholder: string;
    pin: string;
    unpin: string;
    rename: string;
    renamePrompt: string;
    export: string;
    exportShared: string;
    exportCopied: string;
    attachmentOnly: string;
    attach: string;
    camera: string;
    gallery: string;
    file: string;
    removeAttachment: string;
    provider: string;
    voiceOpen: string;
    confirmReminder: string;
    suggestions: { ada: string[]; milo: string[]; nora: string[]; leos: string[]; team: string[]; kapsa: string[] };
  };
  voice: {
    title: string;
    handsFree: string;
    start: string;
    stop: string;
    listening: string;
    speaking: string;
    wake: string;
    wakeHint: string;
    wakeOn: string;
    wakeOff: string;
    unsupported: string;
    sayWake: string;
    transcript: string;
    noMicPermission: string;
    openSettings: string;
    noSpeechService: string;
    goToChat: string;
    dismiss: string;
  };
  reminders: {
    title: string;
    empty: string;
    edit: string;
    save: string;
    delete: string;
    notifyBody: string;
    permissionNeeded: string;
    permissionGranted: string;
    whenLabel: string;
    openList: string;
  };
  bots: {
    title: string;
    new: string;
    intro: string;
    name: string;
    role: string;
    rolePlaceholder: string;
    voice: string;
    cancel: string;
    create: string;
    together: string;
    team: string;
    teamBody: string;
    continue: string;
    open: string;
    delete: string;
    edit: string;
    emoji: string;
    color: string;
    systemPrompt: string;
    provider: string;
    model: string;
    share: string;
    import: string;
    importPaste: string;
    importOk: string;
    importFail: string;
    defaultModel: string;
    ada: BotCopy;
    milo: BotCopy;
    nora: BotCopy;
    leos: BotCopy;
  };
  apps: {
    title: string;
    intro: string;
    empty: string;
    pinned: string;
    sample: string;
    fromChat: string;
    restore: string;
    back: string;
    unpin: string;
    pin: string;
    delete: string;
  };
  pocket: {
    title: string;
    iosLead: string;
    otherLead: string;
    reminders: string;
    notes: string;
    calendar: string;
    siri: string;
    auto: string;
    caps: string;
    reminder: string;
    reminderPlaceholder: string;
    when: string;
    whenPlaceholder: string;
    add: string;
    noReminder: string;
    delete: string;
    share: string;
    shared: string;
    copied: string;
    shareFailed: string;
    search: string;
    searchPlaceholder: string;
    noSearch: string;
    repeat: string;
    repeatNone: string;
    repeatDaily: string;
    repeatWeekly: string;
    repeatWeekdays: string;
    noteTitle: string;
    noteTitlePlaceholder: string;
    noteBody: string;
    noteBodyPlaceholder: string;
    save: string;
    noNote: string;
    openAttachment: string;
    deleteAttachment: string;
    shareTooLarge: string;
    shareIncoming: string;
    shareSaveNote: string;
    shareToChat: string;
    shareDiscard: string;
    event: string;
    eventPlaceholder: string;
    day: string;
    time: string;
    noEvent: string;
    capsLead: string;
    capReminders: string;
    capRemindersHint: string;
    capNotes: string;
    capNotesHint: string;
    capCalendar: string;
    capCalendarHint: string;
    capApps: string;
    capAppsHint: string;
    reset: string;
  };
  brief: {
    title: string;
    overdue: string;
    todayReminders: string;
    todayEvents: string;
    recentNotes: string;
    emptyTitle: string;
    emptyBody: string;
    addReminder: string;
    addNote: string;
    aiButton: string;
    aiHint: string;
    aiLoading: string;
    aiError: string;
    retry: string;
    cancel: string;
    hide: string;
    refresh: string;
  };
  search: {
    placeholder: string;
    filterAll: string;
    filterReminders: string;
    filterNotes: string;
    filterCalendar: string;
    askAi: string;
    emptyTitle: string;
    emptyHint: string;
    resetFilter: string;
    badgeReminder: string;
    badgeNote: string;
    badgeAttachment: string;
    badgeCalendar: string;
  };
  siri: {
    iosLead: string;
    otherLead: string;
    sentence: string;
    placeholder: string;
    run: string;
    trials: string[];
    notify: string;
    notifyOn: string;
    notifyOff: string;
    notifyAria: string;
    morning: string;
    morningHint: string;
    morningAria: string;
    calendar: string;
    recipes: { id: string; title: string; steps: string; query: string }[];
    copied: string;
    copy: string;
    empty: string;
    noNotify: string;
    iosNotify: string;
    blockedNotify: string;
    copyBlocked: string;
    calendarEmpty: string;
    calendarIos: string;
    calendarFile: string;
  };
  shortcuts: {
    section: string;
    title: string;
    sentenceLabel: string;
    sentencePlaceholder: string;
    dictate: string;
    propose: string;
    proposeHint: string;
    manualEntry: string;
    useTemplate: string;
    templateMorningStart: string;
    templateMorningStartBody: string;
    templateShareNote: string;
    templateShareNoteBody: string;
    templateTomorrow: string;
    templateTomorrowBody: string;
    templateEvening: string;
    templateEveningBody: string;
    templateFind: string;
    templateFindBody: string;
    triggerManual: string;
    triggerSchedule: string;
    triggerShare: string;
    triggerMorning: string;
    run: string;
    pin: string;
    edit: string;
    delete: string;
    enabled: string;
    disabled: string;
    history: string;
    historyEmpty: string;
    statusOk: string;
    statusError: string;
    statusRunning: string;
    statusPending: string;
    emptyTitle: string;
    emptyBody: string;
    generating: string;
    cancel: string;
    aiErrorTitle: string;
    aiErrorBody: string;
    retry: string;
    buildManually: string;
    previewTitle: string;
    name: string;
    trigger: string;
    steps: string;
    stepCount: string;
    addStep: string;
    stepLimit: string;
    editStep: string;
    deleteStep: string;
    try: string;
    save: string;
    saveHint: string;
    rejectedTitle: string;
    rejectedBody: string;
    tryDifferently: string;
    pickTemplate: string;
    linkTitle: string;
    linkBody: string;
    linkOpen: string;
    linkCancel: string;
    linkHttpsOnly: string;
    close: string;
    scheduleTime: string;
    pinUnsupported: string;
    deleteConfirm: string;
  };
  settings: {
    title: string;
    back: string;
    language: string;
    hint: string;
    appearance: string;
    theme: string;
    themeSystem: string;
    themeLight: string;
    themeDark: string;
    defaultChat: string;
    defaultChatHint: string;
    defaultPocketto: string;
    defaultTeam: string;
    data: string;
    dataHint: string;
    export: string;
    import: string;
    imported: string;
    importFailed: string;
    clear: string;
    clearConfirm: string;
    cleared: string;
    notifications: string;
    notificationsHint: string;
    notificationsOn: string;
    notificationsOff: string;
    notificationsEnable: string;
    notificationsBlocked: string;
    notificationsUnavailable: string;
    install: string;
    installHint: string;
    installAction: string;
    installReady: string;
    installManual: string;
    installUnavailable: string;
    deploy: string;
    deployHint: string;
    modelKey: string;
    apiKeyLabel: string;
    modelKeyHint: string;
    modelKeyPlaceholder: string;
    modelKeySave: string;
    modelKeyClear: string;
    modelKeySaved: string;
    modelKeyCleared: string;
    modelPick: string;
    modelPickHint: string;
    modelCustom: string;
    modelCustomPlaceholder: string;
    modelCustomUse: string;
    modelRefresh: string;
    modelFromApi: string;
    modelFromBuiltin: string;
    modelFetchFailed: string;
    modelDesc: {
      flagship: string;
      balanced: string;
      fast: string;
      latest: string;
      custom: string;
    };
    providersTitle: string;
    providersHint: string;
    geminiTierHint: string;
    providerXai: string;
    providerOpenAI: string;
    providerGemini: string;
    providerAnthropic: string;
    providerCustom: string;
    baseUrl: string;
    baseUrlHint: string;
    accent: string;
    accentCoral: string;
    accentOcean: string;
    accentForest: string;
    accentViolet: string;
    accentSlate: string;
    voiceTitle: string;
    voiceRate: string;
    voiceVoice: string;
    voiceWake: string;
    backupIncludeKeys: string;
    backupIncludeKeysHint: string;
    onboardingSkip: string;
    designFonts: string;
  };
  launch: {
    done: string;
    remindersOff: string;
    reminder: string;
    notesOff: string;
    note: string;
    calendarOff: string;
    event: string;
    sent: string;
    appMissing: string;
    opened: string;
    unknown: string;
    morningTitle: string;
    morning: string;
  };
  day: { reminders: string; noReminders: string; today: string; noEvents: string };
  context: {
    reminders: string;
    notes: string;
    events: string;
    apps: string;
    none: string;
    noDate: string;
    off: string;
    allOn: string;
    freePhrases: string;
    capReminders: string;
    capNotes: string;
    capCalendar: string;
    capApps: string;
  };
  effects: {
    remindersOff: string;
    reminderMissing: string;
    reminderSaved: string;
    reminderMissingMatch: string;
    reminderDone: string;
    notesOff: string;
    noteEmpty: string;
    noteSaved: string;
    calendarOff: string;
    eventMissing: string;
    eventSaved: string;
    appsOff: string;
    htmlEmpty: string;
    htmlExternal: string;
    appSaved: string;
    appMadeInChat: string;
    miniAppName: string;
    unknownTool: string;
  };
  agent: {
    youAre: string;
    team: string;
    reply: string;
    saved: string;
    emptyPocket: string;
    appWhere: string;
    needKey: string;
    offline: string;
    invalid: string;
    rate: string;
    modelStatus: string;
    modelSilent: string;
    done: string;
    chatFailed: string;
    steps: { reminder: string; done: string; note: string; event: string; app: string };
  };
  tools: {
    createReminder: { description: string; when: string };
    completeReminder: { description: string };
    createNote: { description: string };
    createEvent: { description: string; date: string; time: string };
    buildMiniApp: { description: string; html: string };
  };
  samples: { shop: ShopCopy; habits: HabitCopy; focus: FocusCopy };
  errors: { title: string; unknown: string };
};

const en: Dict = {
  brand: "Pocketto",
  nav: {
    main: "Main",
    chat: "Chat",
    bots: "Bots",
    apps: "Apps",
    pocket: "Pocket",
    settings: "Settings",
    voice: "Voice",
    reminders: "Reminders",
  },
  notice: { back: "Back to Shortcuts", close: "Close" },
  defaults: { note: "Note", customRole: "Custom", agentRole: "Agent" },
  chat: {
    team: "Team",
    list: "Chats",
    new: "New",
    empty: "None yet. Write the first sentence.",
    delete: "Delete",
    deleteChat: "Delete chat",
    closeList: "Close list",
    freeHere: "Free, in this browser",
    free: "free",
    tagline: "A personal agent. No credits, subscription, or API key of your own.",
    thinking: "Thinking…",
    message: "Message",
    stop: "Stop",
    send: "Send",
    yesterday: "yesterday {time}",
    model: "Model",
    modelSwitch: "Change model",
    searchPlaceholder: "Search chats",
    pin: "Pin",
    unpin: "Unpin",
    rename: "Rename",
    renamePrompt: "New chat name",
    export: "Export chat",
    exportShared: "Chat shared.",
    exportCopied: "Chat copied.",
    attachmentOnly: "(attachment)",
    attach: "Attach",
    camera: "Camera",
    gallery: "Gallery",
    file: "File",
    removeAttachment: "Remove attachment",
    provider: "Provider",
    voiceOpen: "Voice",
    confirmReminder: "Save this as a reminder?",
    suggestions: {
      ada: ["Summarize the difference between a savings account and a term deposit."],
      milo: ["Split 18,000 CZK: rent 11,000, food, and the rest."],
      nora: ["A weekend in Vienna by train from Brno, no expensive hotels."],
      leos: ["Make a mini-app: a counter for coffee spending."],
      team: ["Plan a cheap week: work, food, and one trip."],
      kapsa: [
        "Remind me tomorrow morning to buy milk.",
        "Make a mini-app with a weekly budget.",
        "Plan a quiet weekend in Brno.",
        "What do I have in the pocket right now?",
      ],
    },
  },
  voice: {
    title: "Voice",
    handsFree: "Hands-free",
    start: "Start",
    stop: "Stop",
    listening: "Listening…",
    speaking: "Speaking…",
    wake: "Wake word",
    wakeHint: "Say “Hey Pocketto” while this screen is open.",
    wakeOn: "On",
    wakeOff: "Off",
    unsupported: "This browser can't listen.",
    sayWake: "Hey Pocketto",
    transcript: "Transcript",
    noMicPermission: "Pocketto doesn’t have microphone permission. Enable it in device settings.",
    openSettings: "Open settings",
    noSpeechService: "Speech recognition isn’t available on this device. You can keep typing in chat.",
    goToChat: "Go to chat",
    dismiss: "Dismiss",
  },
  reminders: {
    title: "Reminders",
    empty: "No reminders.",
    edit: "Edit",
    save: "Save",
    delete: "Delete",
    notifyBody: "Due now.",
    permissionNeeded: "Allow notifications so reminders can ping.",
    permissionGranted: "Notifications allowed.",
    whenLabel: "When",
    openList: "Open reminders",
  },
  bots: {
    title: "Bots",
    new: "New bot",
    intro: "A role of your own. The chat with it stays in this browser.",
    name: "Name",
    role: "Role",
    rolePlaceholder: "Cook, for example",
    voice: "How they should talk",
    cancel: "Cancel",
    create: "Create",
    together: "Together",
    team: "Team",
    teamBody: "One room. Pocketto brings in Ada, Milo, Nora, and Leoš when they fit.",
    continue: "Continue",
    open: "Open",
    delete: "Delete",
    edit: "Edit",
    emoji: "Emoji",
    color: "Color",
    systemPrompt: "System prompt",
    provider: "Provider",
    model: "Model",
    share: "Share bot",
    import: "Import bot",
    importPaste: "Paste bot JSON",
    importOk: "Bot imported.",
    importFail: "That JSON is not a Pocketto bot.",
    defaultModel: "Default model",
    ada: {
      name: "Ada",
      role: "Research",
      brief: "You summarize, separate fact from guess, and leave one next question. You don't write essays.",
    },
    milo: {
      name: "Milo",
      role: "Budget",
      brief: "You calculate with the numbers the user gave. When a price is missing, you say so and don't invent it.",
    },
    nora: {
      name: "Nora",
      role: "Trips",
      brief: "You plan day by day, with time to get there and one cheaper option. No brochure talk.",
    },
    leos: {
      name: "Leoš",
      role: "Making",
      brief: "You build small mini-apps. The finished document goes into the build_mini_app tool, not as a wall of code in the chat.",
    },
  },
  apps: {
    title: "Apps",
    intro: "The samples work right away. Make another with a sentence in chat, for example “make a mini-app for a budget”.",
    empty: "No apps.",
    pinned: "Pinned",
    sample: "Sample",
    fromChat: "From chat",
    restore: "Restore samples",
    back: "Back",
    unpin: "Unpin",
    pin: "Pin",
    delete: "Delete",
  },
  pocket: {
    title: "Pocket",
    iosLead: "Siri talks to this through Shortcuts. The data stays here.",
    otherLead: "Everything here stays in this browser.",
    reminders: "Reminders",
    notes: "Notes",
    calendar: "Calendar",
    siri: "Siri",
    auto: "Auto",
    caps: "Capabilities",
    reminder: "Reminder",
    reminderPlaceholder: "Call the dentist",
    when: "When",
    whenPlaceholder: "Friday 10:00",
    add: "Add",
    noReminder: "No reminders.",
    delete: "Delete",
    share: "Share",
    shared: "Shared.",
    copied: "Copied.",
    shareFailed: "Sharing failed.",
    search: "Search",
    searchPlaceholder: "Search the pocket",
    noSearch: "Nothing matches.",
    repeat: "Repeat",
    repeatNone: "Once",
    repeatDaily: "Daily",
    repeatWeekly: "Weekly",
    repeatWeekdays: "Weekdays",
    noteTitle: "Title",
    noteTitlePlaceholder: "Weekend shopping",
    noteBody: "Text",
    noteBodyPlaceholder: "bread and butter",
    save: "Save",
    noNote: "No notes.",
    openAttachment: "Open",
    deleteAttachment: "Delete",
    shareTooLarge: "That shared file is larger than 10 MB.",
    shareIncoming: "Shared file",
    shareSaveNote: "Save to note",
    shareToChat: "Add to chat",
    shareDiscard: "Discard",
    event: "Event",
    eventPlaceholder: "Train to Brno",
    day: "Day",
    time: "Time",
    noEvent: "No events.",
    capsLead: "Everything stays in this browser. The agent skips a capability that is off.",
    capReminders: "Reminders",
    capRemindersHint: "The agent may save and check off reminders.",
    capNotes: "Notes",
    capNotesHint: "The agent may save notes.",
    capCalendar: "Calendar",
    capCalendarHint: "The agent may add events.",
    capApps: "Mini-apps",
    capAppsHint: "The agent may assemble a small HTML app.",
    reset: "Delete local data",
  },
  brief: {
    title: "Morning brief",
    overdue: "Overdue",
    todayReminders: "Today’s reminders",
    todayEvents: "Today’s events",
    recentNotes: "Recent notes",
    emptyTitle: "You’re all clear today",
    emptyBody: "No reminders or events scheduled for today.",
    addReminder: "+ Reminder",
    addNote: "+ Note",
    aiButton: "Summarize with AI",
    aiHint: "Sends today’s overview to your AI only when tapped.",
    aiLoading: "Preparing summary…",
    aiError: "Couldn’t load AI summary. Check the connection or API key.",
    retry: "Try again",
    cancel: "Cancel",
    hide: "Hide",
    refresh: "Refresh",
  },
  search: {
    placeholder: "Search Pocket (accent-insensitive)…",
    filterAll: "All",
    filterReminders: "Reminders",
    filterNotes: "Notes",
    filterCalendar: "Calendar",
    askAi: "Ask AI about results",
    emptyTitle: "Nothing found for",
    emptyHint: "Try a shorter query or switch filter to All.",
    resetFilter: "Show all",
    badgeReminder: "Reminder",
    badgeNote: "Note",
    badgeAttachment: "Note · Attachment",
    badgeCalendar: "Calendar",
  },
  siri: {
    iosLead: "Pocketto does not register with Siri directly. Shortcuts opens the sentence here, and Pocketto handles it for free, with no account.",
    otherLead: "Sentences run right here. Siri is on the iOS version and talks to this through Shortcuts.",
    sentence: "Sentence",
    placeholder: "Remind me about milk",
    run: "Run sentence",
    trials: [
      "Remind me tomorrow at 9 to buy milk",
      "Note: dinner ideas",
      "Event tomorrow 18:00 dinner",
      "What do I have today",
      "Open shopping",
    ],
    notify: "Reminder notifications",
    notifyOn: "Allowed",
    notifyOff: "While Pocketto is open",
    notifyAria: "Notifications",
    morning: "Morning overview",
    morningHint: "Between 6 and 11, once a day.",
    morningAria: "Morning overview",
    calendar: "Add to Apple Calendar",
    recipes: [
      {
        id: "phrase",
        title: "A sentence for Siri",
        steps: "Shortcuts: Dictate Text, then Open URLs. After text=, insert the Dictated Text variable. Name the shortcut Pocketto and add it to Siri.",
        query: "action=phrase&text=",
      },
      {
        id: "remind",
        title: "Reminder only",
        steps: "Same steps. Siri dictates just the reminder text. You can add the time with the when parameter.",
        query: "action=remind&text=",
      },
      {
        id: "overview",
        title: "Morning overview",
        steps: "Shortcuts → Automation → Time of Day → Open URLs. Pocketto shows what is waiting today.",
        query: "action=overview",
      },
    ],
    copied: "Copied",
    copy: "Copy link",
    empty: "No sentence yet.",
    noNotify: "This browser can't show notifications.",
    iosNotify: "iPhone shows notifications once Pocketto is on the Home Screen and allowed.",
    blockedNotify: "Notifications are blocked.",
    copyBlocked: "The browser blocked copying. The link is under the recipe.",
    calendarEmpty: "Nothing to put on the calendar yet. Add a time first.",
    calendarIos: "Open the file and tap Add All. Siri then knows the times from Calendar.",
    calendarFile: "pocketto.ics has been downloaded.",
  },
  shortcuts: {
    section: "Shortcuts & Auto",
    title: "Shortcuts",
    sentenceLabel: "Create a shortcut in one sentence",
    sentencePlaceholder: "e.g. every morning, show what I have today",
    dictate: "Dictate shortcut",
    propose: "Suggest shortcut",
    proposeHint: "You’ll see a preview first. It saves only after you confirm.",
    manualEntry: "Build from a template / manually",
    useTemplate: "Use",
    templateMorningStart: "Morning start",
    templateMorningStartBody: "Overdue items, today’s reminders, and today’s events.",
    templateShareNote: "Note from share",
    templateShareNoteBody: "Saves shared text as a new note.",
    templateTomorrow: "Reminder for tomorrow",
    templateTomorrowBody: "Creates a reminder for tomorrow at 9:00.",
    templateEvening: "Evening wrap-up",
    templateEveningBody: "At 20:00, shows unfinished reminders and today’s notes.",
    templateFind: "Find in Pocket",
    templateFindBody: "Searches Pocket, ignoring accents.",
    triggerManual: "Manual",
    triggerSchedule: "Schedule",
    triggerShare: "Share",
    triggerMorning: "Morning",
    run: "Run",
    pin: "Pin to home screen",
    edit: "Edit",
    delete: "Delete",
    enabled: "On",
    disabled: "Off",
    history: "Run history",
    historyEmpty: "No shortcut runs yet.",
    statusOk: "OK",
    statusError: "Error",
    statusRunning: "Running",
    statusPending: "Waiting",
    emptyTitle: "You don’t have any shortcuts yet",
    emptyBody: "Build one from a template or manually. It saves only after the preview.",
    generating: "Suggesting steps…",
    cancel: "Cancel",
    aiErrorTitle: "Couldn’t create the shortcut suggestion",
    aiErrorBody: "Check the connection or API key. Templates and manual building still work.",
    retry: "Try again",
    buildManually: "Build manually",
    previewTitle: "Shortcut preview",
    name: "Shortcut name",
    trigger: "Trigger",
    steps: "Steps",
    stepCount: "{n} / 8 steps",
    addStep: "Add step",
    stepLimit: "A shortcut can have at most 8 steps.",
    editStep: "Edit step",
    deleteStep: "Delete step",
    try: "Try it",
    save: "Save shortcut",
    saveHint: "It saves only when you tap Save shortcut.",
    rejectedTitle: "Pocketto won’t run this action",
    rejectedBody: "Pocketto only runs safe actions inside Pocket — reminders, notes, calendar, and search. It can’t send SMS, switch Wi-Fi, or open another app.",
    tryDifferently: "Try differently",
    pickTemplate: "Choose a template",
    linkTitle: "Open link?",
    linkBody: "Pocketto opens the link only after you confirm.",
    linkOpen: "Open link",
    linkCancel: "Cancel",
    linkHttpsOnly: "Pocketto only opens https links.",
    close: "Close",
    scheduleTime: "Time",
    pinUnsupported: "This launcher can’t pin a home-screen shortcut.",
    deleteConfirm: "Delete this shortcut?",
  },
  settings: {
    title: "Settings",
    back: "Back",
    language: "Language",
    hint: "Pocketto uses this language for the interface and for replies. Commands still work in English and Czech.",
    appearance: "Appearance",
    theme: "Theme",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    defaultChat: "Default chat",
    defaultChatHint: "Used when you tap New in the chat list.",
    defaultPocketto: "Pocketto",
    defaultTeam: "Team",
    data: "Data",
    dataHint: "A backup is a JSON file. Import replaces what is on this device.",
    export: "Export backup",
    import: "Import backup",
    imported: "Backup imported.",
    importFailed: "That file is not a Pocketto backup.",
    clear: "Clear pocket data",
    clearConfirm: "Delete reminders, notes, chats, and apps on this device?",
    cleared: "Local data cleared.",
    notifications: "Notifications",
    notificationsHint: "Timed reminders can ping while Pocketto is open. On Android they also use system alarms after the app is closed, with an inexact fallback if exact alarms are denied.",
    notificationsOn: "On",
    notificationsOff: "Off",
    notificationsEnable: "Allow notifications",
    notificationsBlocked: "Notifications are blocked in the browser.",
    notificationsUnavailable: "This browser cannot show notifications.",
    install: "Install",
    installHint: "Add Pocketto to the home screen for a fuller app feel and offline shell.",
    installAction: "Install Pocketto",
    installReady: "Ready to install.",
    installManual: "Use the browser menu: Add to Home Screen / Install app.",
    installUnavailable: "Install is not offered in this browser session.",
    deploy: "Model chat",
    deployHint: "Longer replies can use a server key, or your own xAI API key stored only on this device.",
    modelKey: "xAI API key",
    apiKeyLabel: "API key",
    modelKeyHint: "Optional. Stored only in this browser or app. Calls api.x.ai directly from the device.",
    modelKeyPlaceholder: "xai-…",
    modelKeySave: "Save key",
    modelKeyClear: "Remove key",
    modelKeySaved: "API key saved on this device.",
    modelKeyCleared: "API key removed.",
    modelPick: "Model",
    modelPickHint: "Used for every chat request when a key is set. With a key, Pocketto loads the catalog from xAI.",
    modelCustom: "Custom model id",
    modelCustomPlaceholder: "e.g. grok-4.7",
    modelCustomUse: "Use",
    modelRefresh: "Refresh models",
    modelFromApi: "From your xAI key",
    modelFromBuiltin: "Built-in list",
    modelFetchFailed: "Could not load the live model list. Showing the built-in options.",
    modelDesc: {
      flagship: "Most capable",
      balanced: "Balanced",
      fast: "Fast and light",
      latest: "Always the current default",
      custom: "Custom id",
    },
    providersTitle: "AI providers",
    providersHint: "Keys stay on this device. Pick a provider per chat or bot, or set a default here.",
    geminiTierHint:
      "Gemini Free tier may use prompts to improve Google products, and some Gemini models are limited or unavailable in the EU/EEA. A paid Gemini API key follows paid-tier data terms. Pocketto sends pocket content to Gemini only after you start a chat that uses this key.",
    providerXai: "xAI",
    providerOpenAI: "OpenAI",
    providerGemini: "Gemini",
    providerAnthropic: "Anthropic",
    providerCustom: "Custom",
    baseUrl: "Base URL",
    baseUrlHint: "OpenAI-compatible endpoint, for example a local Ollama server.",
    accent: "Accent",
    accentCoral: "Coral",
    accentOcean: "Ocean",
    accentForest: "Forest",
    accentViolet: "Violet",
    accentSlate: "Slate",
    voiceTitle: "Voice",
    voiceRate: "Speech rate",
    voiceVoice: "Voice",
    voiceWake: "Wake word",
    backupIncludeKeys: "Include API keys",
    backupIncludeKeysHint: "Off by default. Turn on only when you trust where the file will go.",
    onboardingSkip: "Skip",
    designFonts: "Instrument Sans for UI, Instrument Serif for display.",
  },
  launch: {
    done: "Done.",
    remindersOff: "Reminders are off.",
    reminder: "Reminder: {title}",
    notesOff: "Notes are off.",
    note: "Note: {title}",
    calendarOff: "Calendar is off.",
    event: "Event: {title}",
    sent: "Sent to the chat.",
    appMissing: "That app is not here.",
    opened: "Opened: {name}",
    unknown: "I don't understand that. Try: Remind me tomorrow at 9 to buy milk.",
    morningTitle: "Morning brief",
    morning: "Morning. {summary}",
  },
  day: {
    reminders: "Reminders: {items}.",
    noReminders: "No open reminders.",
    today: "Today: {items}.",
    noEvents: "Nothing scheduled today.",
  },
  context: {
    reminders: "Reminders:",
    notes: "Notes:",
    events: "Events:",
    apps: "Mini-apps:",
    none: "none",
    noDate: "no date",
    off: "Off: {items}.",
    allOn: "Every local capability is on.",
    freePhrases: "Free phrases: remind, note, event, overview, open shopping. On iOS, Siri connects through Shortcuts.",
    capReminders: "reminders",
    capNotes: "notes",
    capCalendar: "calendar",
    capApps: "mini-apps",
  },
  effects: {
    remindersOff: "Reminders are off.",
    reminderMissing: "The reminder needs text.",
    reminderSaved: "Saved reminder: {title}{extra}.",
    reminderMissingMatch: "That reminder isn't in the pocket.",
    reminderDone: "Done: {title}.",
    notesOff: "Notes are off.",
    noteEmpty: "The note is empty.",
    noteSaved: "Saved note: {title}.",
    calendarOff: "Calendar is off.",
    eventMissing: "The event needs a title.",
    eventSaved: "Saved event: {title}{extra}.",
    appsOff: "Mini-apps are off.",
    htmlEmpty: "The mini-app HTML is empty.",
    htmlExternal: "A mini-app can't link out to the web.",
    appSaved: "{name} is in Apps.",
    appMadeInChat: "Created in the chat.",
    miniAppName: "Mini-app",
    unknownTool: "Unknown tool.",
  },
  agent: {
    youAre: "You are {name}, role {role}.",
    team: "Team:",
    reply: "Reply in English, and keep it short. Don't claim you saved anything unless you used a tool. Don't mention credits or subscriptions.",
    saved: "Saved.",
    emptyPocket: "The pocket is empty.",
    appWhere: "{name} is in the Apps tab. From Siri, “Open {open}” opens it.",
    needKey: "I can build a new mini-app when an xAI API key is set in Settings, or when the server has XAI_API_KEY. Shopping, Habits, and Focus are already in Apps.",
    offline: "Without a model key I can file sentences into the pocket: remind, note, event, what do I have today. Add your xAI API key in Settings for a longer chat.",
    invalid: "Invalid request.",
    rate: "Too many requests. Try again in a moment.",
    modelStatus: "The model did not answer ({status}). {detail}",
    modelSilent: "The model did not respond.",
    done: "Done.",
    chatFailed: "The chat didn't go through.",
    steps: { reminder: "Reminder", done: "Done", note: "Note", event: "Event", app: "Mini-app" },
  },
  tools: {
    createReminder: {
      description: "Saves a reminder into the local pocket in this browser.",
      when: "When, in plain language. For example tomorrow 9:00.",
    },
    completeReminder: { description: "Marks a reminder done." },
    createNote: { description: "Saves a note into the local pocket." },
    createEvent: {
      description: "Saves an event into the local calendar.",
      date: "YYYY-MM-DD",
      time: "HH:MM",
    },
    buildMiniApp: {
      description:
        "Saves one small self-contained HTML app. No external URLs. Persistent data only through window.pocketto.save(key, value) and window.pocketto.load(key), which the host adds.",
      html: "A full HTML document, ideally under 5000 characters.",
    },
  },
  samples: {
    shop: {
      name: "Shopping",
      description: "A list that stays in this browser.",
      title: "Shopping",
      placeholder: "Add an item",
      add: "Add",
      empty: "Nothing here.",
      remove: "Delete",
    },
    habits: {
      name: "Habits",
      description: "A weekly grid. No account.",
      title: "Habits",
      lead: "Seven days. Nothing leaves this browser.",
      placeholder: "A glass of water, for example",
      add: "Add",
      remove: "Delete",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    },
    focus: {
      name: "Focus",
      description: "Twenty-five quiet minutes.",
      title: "Focus",
      start: "Start",
      pause: "Pause",
      reset: "Reset",
    },
  },
  errors: { title: "Pocketto stopped", unknown: "Unknown error" },
};

const cs: Dict = {
  brand: "Pocketto",
  nav: {
    main: "Hlavní",
    chat: "Rozhovor",
    bots: "Boti",
    apps: "Aplikace",
    pocket: "Kapsa",
    settings: "Nastavení",
    voice: "Hlas",
    reminders: "Připomínky",
  },
  notice: { back: "Zpět do Zkratek", close: "Zavřít" },
  defaults: { note: "Poznámka", customRole: "Vlastní", agentRole: "Agent" },
  chat: {
    team: "Tým",
    list: "Rozhovory",
    new: "Nový",
    empty: "Zatím žádný. Napiš první větu.",
    delete: "Smazat",
    deleteChat: "Smazat rozhovor",
    closeList: "Zavřít seznam",
    freeHere: "Zdarma, v tomto prohlížeči",
    free: "zdarma",
    tagline: "Osobní agent. Bez kreditů, předplatného i vlastního API klíče.",
    thinking: "Přemýšlím…",
    message: "Zpráva",
    stop: "Stop",
    send: "Poslat",
    yesterday: "včera {time}",
    model: "Model",
    modelSwitch: "Změnit model",
    searchPlaceholder: "Hledat rozhovory",
    pin: "Připnout",
    unpin: "Odepnout",
    rename: "Přejmenovat",
    renamePrompt: "Nový název rozhovoru",
    export: "Exportovat rozhovor",
    exportShared: "Rozhovor sdílen.",
    exportCopied: "Rozhovor zkopírován.",
    attachmentOnly: "(příloha)",
    attach: "Přiložit",
    camera: "Fotoaparát",
    gallery: "Galerie",
    file: "Soubor",
    removeAttachment: "Odebrat přílohu",
    provider: "Poskytovatel",
    voiceOpen: "Hlas",
    confirmReminder: "Uložit tohle jako připomínku?",
    suggestions: {
      ada: ["Shrň rozdíl mezi spořicím účtem a termínovaným vkladem."],
      milo: ["Rozpočítej 18 000 Kč: nájem 11 000, jídlo a zbytek."],
      nora: ["Víkend ve Vídni vlakem z Brna, bez drahých hotelů."],
      leos: ["Udělej miniaplikaci: počítadlo výdajů na kávu."],
      team: ["Naplánujte levný týden: práce, jídlo a jeden výlet."],
      kapsa: [
        "Připomeň mi zítra ráno koupit mléko.",
        "Udělej miniaplikaci s týdenním rozpočtem.",
        "Naplánuj tichý víkend v Brně.",
        "Co mám teď v kapse?",
      ],
    },
  },
  voice: {
    title: "Hlas",
    handsFree: "Bez rukou",
    start: "Spustit",
    stop: "Stop",
    listening: "Poslouchám…",
    speaking: "Mluvím…",
    wake: "Probuzení",
    wakeHint: "Řekni „Ahoj Pocketto“, dokud je tato obrazovka otevřená.",
    wakeOn: "Zapnuto",
    wakeOff: "Vypnuto",
    unsupported: "Tento prohlížeč neumí poslouchat.",
    sayWake: "Ahoj Pocketto",
    transcript: "Přepis",
    noMicPermission: "Pocketto nemá oprávnění k mikrofonu. Povol ho v nastavení zařízení.",
    openSettings: "Otevřít nastavení",
    noSpeechService: "Na tomto zařízení chybí služba rozpoznávání řeči. Můžeš dál psát v chatu.",
    goToChat: "Přejít do chatu",
    dismiss: "Zavřít",
  },
  reminders: {
    title: "Připomínky",
    empty: "Žádná připomínka.",
    edit: "Upravit",
    save: "Uložit",
    delete: "Smazat",
    notifyBody: "Právě teď.",
    permissionNeeded: "Povol oznámení, ať připomínky můžou pípnout.",
    permissionGranted: "Oznámení jsou povolená.",
    whenLabel: "Kdy",
    openList: "Otevřít připomínky",
  },
  bots: {
    title: "Boti",
    new: "Nový bot",
    intro: "Vlastní role. Rozhovor s ním zůstane v tomto prohlížeči.",
    name: "Jméno",
    role: "Role",
    rolePlaceholder: "Třeba kuchař",
    voice: "Jak má mluvit",
    cancel: "Zrušit",
    create: "Vytvořit",
    together: "Společně",
    team: "Tým",
    teamBody: "Jedna místnost. Pocketto bere hlasy Ady, Mila, Nory a Leoše, když se hodí.",
    continue: "Pokračovat",
    open: "Otevřít",
    delete: "Smazat",
    edit: "Upravit",
    emoji: "Emoji",
    color: "Barva",
    systemPrompt: "Systémový prompt",
    provider: "Poskytovatel",
    model: "Model",
    share: "Sdílet bota",
    import: "Importovat bota",
    importPaste: "Vlož JSON bota",
    importOk: "Bot je načtený.",
    importFail: "Ten JSON není bot Pocketto.",
    defaultModel: "Výchozí model",
    ada: {
      name: "Ada",
      role: "Výzkum",
      brief: "Shrnuješ, odděluješ fakt od dohadu a na konci necháš jednu další otázku. Nepíšeš eseje.",
    },
    milo: {
      name: "Milo",
      role: "Rozpočet",
      brief: "Počítáš s čísly, která uživatel uvedl. Když cena chybí, řekneš to a nehádáš ji.",
    },
    nora: {
      name: "Nora",
      role: "Cesty",
      brief: "Skládáš den po dni, s časem na přesun a jednou levnější variantou. Bez katalogových řečí.",
    },
    leos: {
      name: "Leoš",
      role: "Tvorba",
      brief: "Stavíš malé miniaplikace. Hotový dokument patří do nástroje build_mini_app, ne jako zeď kódu do chatu.",
    },
  },
  apps: {
    title: "Aplikace",
    intro: "Ukázky fungují hned. Novou vyrobíš větou v rozhovoru, třeba „udělej miniaplikaci na rozpočet“.",
    empty: "Žádná aplikace.",
    pinned: "Připnutá",
    sample: "Ukázka",
    fromChat: "Z rozhovoru",
    restore: "Obnovit ukázky",
    back: "Zpět",
    unpin: "Odepnout",
    pin: "Připnout",
    delete: "Smazat",
  },
  pocket: {
    title: "Kapsa",
    iosLead: "Siri sem mluví přes Zkratky. Data zůstávají tady.",
    otherLead: "Všechno tady zůstává v tomto prohlížeči.",
    reminders: "Připomínky",
    notes: "Poznámky",
    calendar: "Kalendář",
    siri: "Siri",
    auto: "Auto",
    caps: "Schopnosti",
    reminder: "Připomínka",
    reminderPlaceholder: "Zavolat zubaři",
    when: "Kdy",
    whenPlaceholder: "pátek 10:00",
    add: "Přidat",
    noReminder: "Žádná připomínka.",
    delete: "Smazat",
    share: "Sdílet",
    shared: "Sdíleno.",
    copied: "Zkopírováno.",
    shareFailed: "Sdílení selhalo.",
    search: "Hledat",
    searchPlaceholder: "Hledat v kapse",
    noSearch: "Nic neodpovídá.",
    repeat: "Opakování",
    repeatNone: "Jednou",
    repeatDaily: "Denně",
    repeatWeekly: "Týdně",
    repeatWeekdays: "Pracovní dny",
    noteTitle: "Název",
    noteTitlePlaceholder: "Nákup na víkend",
    noteBody: "Text",
    noteBodyPlaceholder: "chleba a máslo",
    save: "Uložit",
    noNote: "Žádná poznámka.",
    openAttachment: "Otevřít",
    deleteAttachment: "Smazat",
    shareTooLarge: "Sdílený soubor je větší než 10 MB.",
    shareIncoming: "Sdílený soubor",
    shareSaveNote: "Uložit do poznámky",
    shareToChat: "Vložit do chatu",
    shareDiscard: "Zahodit",
    event: "Událost",
    eventPlaceholder: "Vlak do Brna",
    day: "Den",
    time: "Čas",
    noEvent: "Žádná událost.",
    capsLead: "Všechno zůstává v tomto prohlížeči. Vypnutou schopnost agent přeskočí.",
    capReminders: "Připomínky",
    capRemindersHint: "Agent smí ukládat a odškrtávat připomínky.",
    capNotes: "Poznámky",
    capNotesHint: "Agent smí ukládat poznámky.",
    capCalendar: "Kalendář",
    capCalendarHint: "Agent smí přidávat události.",
    capApps: "Miniaplikace",
    capAppsHint: "Agent smí složit malou HTML aplikaci.",
    reset: "Smazat místní data",
  },
  brief: {
    title: "Ranní přehled",
    overdue: "Po termínu",
    todayReminders: "Dnešní připomínky",
    todayEvents: "Dnešní události",
    recentNotes: "Poslední poznámky",
    emptyTitle: "Dnes máš volno",
    emptyBody: "Žádné připomínky ani události na dnešek.",
    addReminder: "+ Připomínka",
    addNote: "+ Poznámka",
    aiButton: "Shrnout pomocí AI",
    aiHint: "Odešle dnešní přehled modelu až po klepnutí.",
    aiLoading: "Připravuji shrnutí…",
    aiError: "AI shrnutí se nepodařilo načíst. Zkontroluj připojení nebo API klíč.",
    retry: "Zkusit znovu",
    cancel: "Zrušit",
    hide: "Skrýt",
    refresh: "Obnovit",
  },
  search: {
    placeholder: "Hledat v kapse (bez diakritiky)…",
    filterAll: "Vše",
    filterReminders: "Připomínky",
    filterNotes: "Poznámky",
    filterCalendar: "Kalendář",
    askAi: "Zeptat se AI nad výsledky",
    emptyTitle: "Nic nenalezeno pro",
    emptyHint: "Zkus kratší výraz nebo přepni filtr na Vše.",
    resetFilter: "Zobrazit vše",
    badgeReminder: "Připomínka",
    badgeNote: "Poznámka",
    badgeAttachment: "Poznámka · Příloha",
    badgeCalendar: "Kalendář",
  },
  siri: {
    iosLead: "Siri Pocketto přímo neregistruje. Ve Zkratkách otevře větu tady a Pocketto ji vyřídí zdarma, bez účtu.",
    otherLead: "Věty běží přímo tady. Siri je na verzi iOS a mluví sem přes Zkratky.",
    sentence: "Věta",
    placeholder: "Připomeň mi mléko",
    run: "Spustit větu",
    trials: [
      "Připomeň mi zítra v 9 koupit mléko",
      "Poznámka: nápady na večeři",
      "Událost zítra 18:00 večeře",
      "Co mám dnes",
      "Otevři nákup",
    ],
    notify: "Oznámení připomínek",
    notifyOn: "Povoleno",
    notifyOff: "Až je Pocketto otevřená",
    notifyAria: "Oznámení",
    morning: "Ranní přehled",
    morningHint: "Mezi 6. a 11. hodinou, jednou denně.",
    morningAria: "Ranní přehled",
    calendar: "Do Kalendáře Apple",
    recipes: [
      {
        id: "veta",
        title: "Věta pro Siri",
        steps: "Zkratky: Diktovat text, pak Otevřít URL. Za text= vlož proměnnou Diktovaný text. Pojmenuj zkratku Pocketto a přidej ji do Siri.",
        query: "akce=veta&text=",
      },
      {
        id: "pripomen",
        title: "Jen připomínka",
        steps: "Stejný postup. Siri nadiktuje jen text připomínky, čas můžeš doplnit parametrem kdy.",
        query: "akce=pripomen&text=",
      },
      {
        id: "prehled",
        title: "Ranní přehled",
        steps: "Zkratky → Automatizace → Denní doba → Otevřít URL. Pocketto ukáže, co dnes visí.",
        query: "akce=prehled",
      },
    ],
    copied: "Zkopírováno",
    copy: "Kopírovat odkaz",
    empty: "Zatím žádná věta.",
    noNotify: "Tento prohlížeč oznámení neumí.",
    iosNotify: "iPhone pustí oznámení, až je Pocketto na ploše a povolená.",
    blockedNotify: "Oznámení jsou zakázaná.",
    copyBlocked: "Kopírování prohlížeč zablokoval. Odkaz je pod receptem.",
    calendarEmpty: "Není co vložit do Kalendáře. Nejdřív přidej termín.",
    calendarIos: "Otevři soubor a dej Přidat vše. Siri pak termíny zná z Kalendáře.",
    calendarFile: "Soubor pocketto.ics je stažený.",
  },
  shortcuts: {
    section: "Zkratky a Auto",
    title: "Zkratky",
    sentenceLabel: "Vytvořit zkratku jednou větou",
    sentencePlaceholder: "Např. každé ráno ukaž, co mám dnes",
    dictate: "Nadiktovat zkratku",
    propose: "Navrhnout zkratku",
    proposeHint: "Návrh se jen ukáže. Uloží se až po náhledu a tvém potvrzení.",
    manualEntry: "Složit ze šablony / ručně",
    useTemplate: "Použít",
    templateMorningStart: "Ranní start",
    templateMorningStartBody: "Po termínu, dnešní připomínky a dnešní události.",
    templateShareNote: "Poznámka ze sdílení",
    templateShareNoteBody: "Uloží sdílený text jako novou poznámku.",
    templateTomorrow: "Připomínka na zítřek",
    templateTomorrowBody: "Vytvoří připomínku na zítřek v 9:00.",
    templateEvening: "Večerní shrnutí",
    templateEveningBody: "Ve 20:00 ukáže nesplněné připomínky a dnešní poznámky.",
    templateFind: "Najít v kapse",
    templateFindBody: "Vyhledá výraz v kapse bez ohledu na diakritiku.",
    triggerManual: "Ručně",
    triggerSchedule: "Plán",
    triggerShare: "Sdílení",
    triggerMorning: "Ráno",
    run: "Spustit",
    pin: "Připnout na plochu",
    edit: "Upravit",
    delete: "Smazat",
    enabled: "Zapnuto",
    disabled: "Vypnuto",
    history: "Historie běhů",
    historyEmpty: "Zatím žádný běh zkratky.",
    statusOk: "OK",
    statusError: "Chyba",
    statusRunning: "Probíhá",
    statusPending: "Čeká",
    emptyTitle: "Zatím nemáš žádné zkratky",
    emptyBody: "Slož ji ze šablony, nebo ručně. Uloží se až po náhledu.",
    generating: "Navrhuji kroky…",
    cancel: "Zrušit",
    aiErrorTitle: "Návrh zkratky se nepodařilo vytvořit",
    aiErrorBody: "Zkontroluj připojení nebo API klíč. Šablony a ruční skládání fungují dál.",
    retry: "Zkusit znovu",
    buildManually: "Složit ručně",
    previewTitle: "Náhled zkratky",
    name: "Název zkratky",
    trigger: "Spouštěč",
    steps: "Kroky",
    stepCount: "{n} / 8 kroků",
    addStep: "Přidat krok",
    stepLimit: "Zkratka může mít nejvýš 8 kroků.",
    editStep: "Upravit krok",
    deleteStep: "Smazat krok",
    try: "Vyzkoušet",
    save: "Uložit zkratku",
    saveHint: "Uloží se jen po klepnutí na Uložit zkratku.",
    rejectedTitle: "Tuhle akci Pocketto nespustí",
    rejectedBody: "Pocketto spouští jen bezpečné akce uvnitř kapsy — připomínky, poznámky, kalendář a hledání. Poslat SMS, přepnout Wi-Fi ani otevřít cizí aplikaci neumí.",
    tryDifferently: "Zkusit jinak",
    pickTemplate: "Vybrat ze šablon",
    linkTitle: "Otevřít odkaz?",
    linkBody: "Pocketto otevře odkaz až po tvém potvrzení.",
    linkOpen: "Otevřít odkaz",
    linkCancel: "Zrušit",
    linkHttpsOnly: "Pocketto otevírá jen odkazy https.",
    close: "Zavřít",
    scheduleTime: "Čas",
    pinUnsupported: "Tento launcher neumí připnout zkratku na plochu.",
    deleteConfirm: "Smazat tuto zkratku?",
  },
  settings: {
    title: "Nastavení",
    back: "Zpět",
    language: "Jazyk",
    hint: "Pocketto v tomhle jazyce ukazuje rozhraní a odpovídá. Příkazy můžeš dál psát česky i anglicky.",
    appearance: "Vzhled",
    theme: "Motiv",
    themeSystem: "Systém",
    themeLight: "Světlý",
    themeDark: "Tmavý",
    defaultChat: "Výchozí rozhovor",
    defaultChatHint: "Použije se po klepnutí na Nový v seznamu rozhovorů.",
    defaultPocketto: "Pocketto",
    defaultTeam: "Tým",
    data: "Data",
    dataHint: "Záloha je JSON soubor. Import nahradí data na tomto zařízení.",
    export: "Exportovat zálohu",
    import: "Importovat zálohu",
    imported: "Záloha je načtená.",
    importFailed: "Ten soubor není záloha Pocketto.",
    clear: "Smazat data kapsy",
    clearConfirm: "Smazat připomínky, poznámky, rozhovory a aplikace na tomto zařízení?",
    cleared: "Místní data jsou smazaná.",
    notifications: "Oznámení",
    notificationsHint: "Připomínky s časem můžou pípnout, dokud je Pocketto otevřená. Na Androidu jdou i přes systémové budíky po zavření aplikace; když přesné budíky zamítneš, použije se nepřesný fallback.",
    notificationsOn: "Zapnuto",
    notificationsOff: "Vypnuto",
    notificationsEnable: "Povolit oznámení",
    notificationsBlocked: "Oznámení jsou v prohlížeči zakázaná.",
    notificationsUnavailable: "Tento prohlížeč oznámení neumí.",
    install: "Instalace",
    installHint: "Přidej Pocketto na plochu pro pocit aplikace a offline shell.",
    installAction: "Nainstalovat Pocketto",
    installReady: "Připraveno k instalaci.",
    installManual: "Použij menu prohlížeče: Přidat na plochu / Instalovat aplikaci.",
    installUnavailable: "Instalace v této relaci prohlížeče nejde nabídnout.",
    deploy: "Modelový chat",
    deployHint: "Delší odpovědi můžou použít serverový klíč, nebo vlastní xAI API klíč uložený jen na tomto zařízení.",
    modelKey: "xAI API klíč",
    apiKeyLabel: "API klíč",
    modelKeyHint: "Volitelné. Ukládá se jen v tomto prohlížeči nebo aplikaci. Volá api.x.ai přímo ze zařízení.",
    modelKeyPlaceholder: "xai-…",
    modelKeySave: "Uložit klíč",
    modelKeyClear: "Odstranit klíč",
    modelKeySaved: "API klíč je uložený na tomto zařízení.",
    modelKeyCleared: "API klíč je odstraněný.",
    modelPick: "Model",
    modelPickHint: "Použije se pro každý chat, když je nastavený klíč. S klíčem Pocketto načte katalog z xAI.",
    modelCustom: "Vlastní id modelu",
    modelCustomPlaceholder: "např. grok-4.7",
    modelCustomUse: "Použít",
    modelRefresh: "Obnovit modely",
    modelFromApi: "Z tvého xAI klíče",
    modelFromBuiltin: "Vestavěný seznam",
    modelFetchFailed: "Živý seznam modelů se nepodařilo načíst. Ukazuju vestavěné možnosti.",
    modelDesc: {
      flagship: "Nejschopnější",
      balanced: "Vyvážený",
      fast: "Rychlý a lehký",
      latest: "Vždy aktuální výchozí",
      custom: "Vlastní id",
    },
    providersTitle: "AI poskytovatelé",
    providersHint: "Klíče zůstávají na tomto zařízení. Poskytovatele zvolíš u chatu nebo bota, nebo výchozí tady.",
    geminiTierHint:
      "Bezplatná úroveň Gemini může používat výzvy ke zlepšování služeb Google a některé modely Gemini jsou v EU/EHP omezené nebo nedostupné. Placený Gemini API klíč se řídí podmínkami placené úrovně. Pocketto pošle obsah kapsy do Gemini jen poté, co sám spustíš chat s tímto klíčem.",
    providerXai: "xAI",
    providerOpenAI: "OpenAI",
    providerGemini: "Gemini",
    providerAnthropic: "Anthropic",
    providerCustom: "Vlastní",
    baseUrl: "Základní URL",
    baseUrlHint: "Endpoint kompatibilní s OpenAI, třeba místní Ollama.",
    accent: "Akcent",
    accentCoral: "Korál",
    accentOcean: "Oceán",
    accentForest: "Les",
    accentViolet: "Fialová",
    accentSlate: "Břidlice",
    voiceTitle: "Hlas",
    voiceRate: "Rychlost řeči",
    voiceVoice: "Hlas",
    voiceWake: "Probuzení",
    backupIncludeKeys: "Zahrnout API klíče",
    backupIncludeKeysHint: "Ve výchozím stavu vypnuto. Zapni jen tam, kam souboru věříš.",
    onboardingSkip: "Přeskočit",
    designFonts: "Instrument Sans pro rozhraní, Instrument Serif pro nadpisy.",
  },
  launch: {
    done: "Hotovo.",
    remindersOff: "Připomínky jsou vypnuté.",
    reminder: "Připomínka: {title}",
    notesOff: "Poznámky jsou vypnuté.",
    note: "Poznámka: {title}",
    calendarOff: "Kalendář je vypnutý.",
    event: "Událost: {title}",
    sent: "Posláno do rozhovoru.",
    appMissing: "Ta aplikace tu není.",
    opened: "Otevřeno: {name}",
    unknown: "Tomu nerozumím. Zkus: Připomeň mi zítra v 9 koupit mléko.",
    morningTitle: "Ranní přehled",
    morning: "Ráno. {summary}",
  },
  day: {
    reminders: "Připomínky: {items}.",
    noReminders: "Žádná otevřená připomínka.",
    today: "Dnes: {items}.",
    noEvents: "Dnes žádná událost.",
  },
  context: {
    reminders: "Připomínky:",
    notes: "Poznámky:",
    events: "Události:",
    apps: "Miniaplikace:",
    none: "žádné",
    noDate: "bez data",
    off: "Vypnuto: {items}.",
    allOn: "Všechny místní schopnosti jsou zapnuté.",
    freePhrases: "Věty bez placení: připomeň, poznámka, událost, přehled, otevři nákup. Na iOS je Siri napojená přes Zkratky.",
    capReminders: "připomínky",
    capNotes: "poznámky",
    capCalendar: "kalendář",
    capApps: "miniaplikace",
  },
  effects: {
    remindersOff: "Připomínky jsou vypnuté.",
    reminderMissing: "Chybí text připomínky.",
    reminderSaved: "Uložena připomínka: {title}{extra}.",
    reminderMissingMatch: "Taková připomínka v kapse není.",
    reminderDone: "Hotovo: {title}.",
    notesOff: "Poznámky jsou vypnuté.",
    noteEmpty: "Poznámka je prázdná.",
    noteSaved: "Uložena poznámka: {title}.",
    calendarOff: "Kalendář je vypnutý.",
    eventMissing: "Chybí název události.",
    eventSaved: "Uložena událost: {title}{extra}.",
    appsOff: "Miniaplikace jsou vypnuté.",
    htmlEmpty: "HTML miniaplikace je prázdné.",
    htmlExternal: "Miniaplikace nesmí odkazovat ven.",
    appSaved: "Miniaplikace {name} je v Aplikacích.",
    appMadeInChat: "Vytvořeno v rozhovoru.",
    miniAppName: "Miniaplikace",
    unknownTool: "Neznámý nástroj.",
  },
  agent: {
    youAre: "Jsi {name}, role {role}.",
    team: "Tým:",
    reply: "Odpovídej česky a krátce. Nic neukládej slovy, jen nástrojem. Neodkazuj na kredity ani předplatné.",
    saved: "Uloženo.",
    emptyPocket: "Pocketto je prázdné.",
    appWhere: "{name} je v záložce Aplikace. Ze Siri ji otevře věta „Otevři {open}“.",
    needKey: "Novou miniaplikaci složím, když je v Nastavení xAI API klíč, nebo když je na serveru XAI_API_KEY. Ukázky Nákup, Návyky a Soustředění už v Aplikacích jsou.",
    offline: "Bez modelového klíče umím věty do kapsy: připomeň, poznámka, událost, co mám dnes. Delší rozhovor zapneš vlastním xAI API klíčem v Nastavení.",
    invalid: "Neplatný požadavek.",
    rate: "Příliš mnoho požadavků. Zkus to za chvíli.",
    modelStatus: "Model neodpověděl ({status}). {detail}",
    modelSilent: "Model se neozval.",
    done: "Hotovo.",
    chatFailed: "Rozhovor se nepodařil.",
    steps: { reminder: "Připomínka", done: "Hotovo", note: "Poznámka", event: "Událost", app: "Miniaplikace" },
  },
  tools: {
    createReminder: {
      description: "Uloží připomínku do místní kapsy v prohlížeči.",
      when: "Kdy, volným textem. Třeba zítra 9:00.",
    },
    completeReminder: { description: "Označí připomínku jako hotovou." },
    createNote: { description: "Uloží poznámku do místní kapsy." },
    createEvent: {
      description: "Uloží událost do místního kalendáře.",
      date: "YYYY-MM-DD",
      time: "HH:MM",
    },
    buildMiniApp: {
      description:
        "Uloží jednu malou samostatnou HTML aplikaci. Bez externích URL. Trvalá data jen přes window.pocketto.save(key, value) a window.pocketto.load(key), které doplní hostitel.",
      html: "Celý HTML dokument, ideálně pod 5000 znaků.",
    },
  },
  samples: {
    shop: {
      name: "Nákup",
      description: "Seznam, který zůstane v tomto prohlížeči.",
      title: "Nákup",
      placeholder: "Přidat položku",
      add: "Přidat",
      empty: "Nic tu není.",
      remove: "Smazat",
    },
    habits: {
      name: "Návyky",
      description: "Týdenní mřížka. Bez účtu.",
      title: "Návyky",
      lead: "Sedm dní. Nic se neposílá ven.",
      placeholder: "Třeba sklenice vody",
      add: "Přidat",
      remove: "Smazat",
      days: ["po", "út", "st", "čt", "pá", "so", "ne"],
    },
    focus: {
      name: "Soustředění",
      description: "Dvacet pět minut ticha.",
      title: "Soustředění",
      start: "Spustit",
      pause: "Pauza",
      reset: "Reset",
    },
  },
  errors: { title: "Pocketto se zastavil", unknown: "Neznámá chyba" },
};

export const DICTS: Record<Locale, Dict> = { en, cs };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function dict(locale: string | null | undefined): Dict {
  return isLocale(locale) ? DICTS[locale] : DICTS.en;
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}
