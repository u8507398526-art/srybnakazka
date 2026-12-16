import type { HeroItem, Lang, OrderStatus, ScenarioItem, SiteSettings } from '../types';

export const DEFAULT_SETTINGS: SiteSettings = {
  baseScenarioPrice: 400,
  extraHeroPrice: 100,
  baseScenarioPricePln: 40,
  extraHeroPricePln: 10,
  maxHeroes: 3,
  currency: 'грн',
  contactEmail: 'hello@lyst-novoho-roku.example',
  telegramHandle: '@lyst_novoho_roku',
  telegramUrl: 'https://t.me/lyst_novoho_roku',
  paymentLink: '',
  paymentLinkPl: '',
  privatCardUa: '',
  blikPhonePl: '+48 451 641 095',
  bankAccountPl: '',
  paymentNoteUa: '',
  paymentNotePl: '',
  formspreeEndpoint: '',
  promoCode: '',
  promoDiscountPercent: 0,
  musicUrl: '',
  catalogSeeded: false,
};

export const DEFAULT_SCENARIOS: ScenarioItem[] = [
  {
    id: 'sribna-kazka',
    titleUk: 'Срібна казка',
    titleRu: 'Серебряная сказка',
    descUk: 'Чарівна зимова історія, де Сніговик, весела Коза та Дід Мороз особисто вітають вашу дитину на ім’я, хвалять за добрі справи та дарують новорічне диво.',
    descRu: 'Волшебная зимняя история, где Снеговик, весёлая Коза и Дед Мороз лично поздравляют вашего ребёнка по имени, хвалят за добрые дела и дарят новогоднее чудо.',
    durationUk: '~5 хвилин',
    durationRu: '~5 минут',
    priceOverride: 0,
    iconKey: 'star',
    imageUrl: '',
    videoPreviewUrl: '',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'letter-envelope',
    titleUk: 'Лист із конверта',
    titleRu: 'Письмо из конверта',
    descUk: 'Герой вилітає з чарівного конверта, хвалить дитину за добру справу, і разом вони запалюють новорічну ялинку.',
    descRu: 'Герой вылетает из волшебного конверта, хвалит ребёнка за доброе дело, и вместе они зажигают новогоднюю ёлочку.',
    durationUk: '~5 хвилин',
    durationRu: '~5 минут',
    priceOverride: 0,
    iconKey: 'envelope',
    imageUrl: '',
    videoPreviewUrl: '',
    active: false,
    sortOrder: 2,
  },
  {
    id: 'st-nicholas-mission',
    titleUk: 'Місія від Святого Миколая',
    titleRu: 'Миссия от Святого Николая',
    descUk: 'Герой звертається по допомогу до дитини: разом потрібно розгадати підказку та знайти загублений подарунок.',
    descRu: 'Герой просит ребёнка о помощи: вместе нужно разгадать подсказку и отыскать потерявшийся подарок.',
    durationUk: '~5 хвилин',
    durationRu: '~5 минут',
    priceOverride: 0,
    iconKey: 'gift',
    imageUrl: '',
    videoPreviewUrl: '',
    active: false,
    sortOrder: 3,
  },
  {
    id: 'new-year-concert',
    titleUk: 'Новорічний концерт',
    titleRu: 'Новогодний концерт',
    descUk: 'Герой весело співає й танцює під святкову мелодію, а ваша дитина стає головним «диригентом» концерту.',
    descRu: 'Герой весело поёт и танцует под праздничную мелодию, а ваш ребёнок становится главным «дирижёром» концерта.',
    durationUk: '~5 хвилин',
    durationRu: '~5 минут',
    priceOverride: 0,
    iconKey: 'music',
    imageUrl: '',
    videoPreviewUrl: '',
    active: false,
    sortOrder: 4,
  },
];

export const DEFAULT_HEROES: HeroItem[] = [
  {
    id: 'kotygoroshko',
    nameUk: 'Котигорошко',
    nameRu: 'Котигорошко',
    descUk: 'Маленький, але дуже сильний богатир',
    descRu: 'Маленький, но очень сильный богатырь',
    svgKey: 'kotygoroshko',
    imageUrl: '',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'ivasyk-telesyk',
    nameUk: 'Івасик-Телесик',
    nameRu: 'Ивасик-Телесик',
    descUk: 'Сміливий хлопчик',
    descRu: 'Смелый мальчик',
    svgKey: 'ivasyk-telesyk',
    imageUrl: '',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'lysycka-sestrychka',
    nameUk: 'Лисичка-Сестричка',
    nameRu: 'Лисичка-Сестричка',
    descUk: 'Хитра й весела',
    descRu: 'Хитрая и весёлая',
    svgKey: 'lysycka-sestrychka',
    imageUrl: '',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'kolobok',
    nameUk: 'Колобок',
    nameRu: 'Колобок',
    descUk: 'Круглий і кумедний',
    descRu: 'Круглый и забавный',
    svgKey: 'kolobok',
    imageUrl: '',
    active: true,
    sortOrder: 4,
  },
  {
    id: 'rukavychka',
    nameUk: 'Рукавичка',
    nameRu: 'Рукавичка',
    descUk: 'Звірята в тепленькій рукавичці',
    descRu: 'Зверята в тёплой рукавичке',
    svgKey: 'rukavychka',
    imageUrl: '',
    active: true,
    sortOrder: 5,
  },
  {
    id: 'mavka',
    nameUk: 'Мавка',
    nameRu: 'Мавка',
    descUk: 'Лісова фея',
    descRu: 'Лесная фея',
    svgKey: 'mavka',
    imageUrl: '',
    active: true,
    sortOrder: 6,
  },
  {
    id: 'lisovyk',
    nameUk: 'Лісовик',
    nameRu: 'Лесовик',
    descUk: 'Добрий хранитель лісу',
    descRu: 'Добрый хранитель леса',
    svgKey: 'lisovyk',
    imageUrl: '',
    active: true,
    sortOrder: 7,
  },
  {
    id: 'kit-murchyk',
    nameUk: 'Кіт Мурчик',
    nameRu: 'Кот Мурчик',
    descUk: 'Пухнастий веселун',
    descRu: 'Пушистый весельчак',
    svgKey: 'kit-murchyk',
    imageUrl: '',
    active: true,
    sortOrder: 8,
  },
  {
    id: 'pes-sirko',
    nameUk: 'Пес Сірко',
    nameRu: 'Пёс Сирко',
    descUk: 'Вірний друг',
    descRu: 'Верный друг',
    svgKey: 'pes-sirko',
    imageUrl: '',
    active: true,
    sortOrder: 9,
  },
  {
    id: 'snizhko',
    nameUk: 'Сніжко',
    nameRu: 'Снежко',
    descUk: 'Наш талісман, сніговик-листоноша',
    descRu: 'Наш талисман, снеговик-почтальон',
    svgKey: 'snizhko',
    imageUrl: '',
    active: true,
    sortOrder: 10,
  },
  {
    id: 'pukhnastyk',
    nameUk: 'Пухнастик',
    nameRu: 'Пушистик',
    descUk: 'Наш талісман, зайчик-помічник',
    descRu: 'Наш талисман, зайчик-помощник',
    svgKey: 'pukhnastyk',
    imageUrl: '',
    active: true,
    sortOrder: 11,
  },
  {
    id: 'did-moroz-mykolay',
    nameUk: 'Дід Мороз і Святий Миколай',
    nameRu: 'Дед Мороз и Святой Николай',
    descUk: 'Головні зимові чарівники',
    descRu: 'Главные зимние волшебники',
    svgKey: 'did-moroz-mykolay',
    imageUrl: '',
    active: true,
    sortOrder: 12,
  },
  {
    id: 'koza',
    nameUk: 'Весела Коза',
    nameRu: 'Весёлая Коза',
    descUk: 'Святкова героїня зі «Срібної казки»',
    descRu: 'Праздничная героиня из «Срібної казки»',
    svgKey: 'koza',
    imageUrl: '',
    active: true,
    sortOrder: 13,
  },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { uk: string; ru: string; colorClass: string }
> = {
  new: { uk: 'Нове', ru: 'Новое', colorClass: 'text-amber-300 bg-amber-500/15 border-amber-400/35' },
  confirmed: { uk: 'Підтверджено', ru: 'Подтверждено', colorClass: 'text-sky-300 bg-sky-500/15 border-sky-400/35' },
  paid: { uk: 'Оплачено', ru: 'Оплачено', colorClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/35' },
  in_progress: { uk: 'У роботі', ru: 'В работе', colorClass: 'text-indigo-200 bg-indigo-500/20 border-indigo-400/35' },
  done: { uk: 'Готово', ru: 'Готово', colorClass: 'text-green-200 bg-green-600/25 border-green-400/45' },
  cancelled: { uk: 'Скасовано', ru: 'Отменено', colorClass: 'text-rose-300 bg-rose-500/15 border-rose-400/35' },
};

export const STOREFRONT_I18N: Record<
  Lang,
  {
    pageTitle: string;
    brandName: string;
    navHow: string;
    navScenarios: string;
    navHeroes: string;
    navFaq: string;
    navOrder: string;
    heroMetaAge: string;
    heroMetaTime: string;
    heroMetaDelivery: string;
    heroTitleLead: string;
    heroTitleAccent: string;
    heroSubtitle: string;
    heroCta: string;
    heroPricePrefix: string;
    heroPriceSuffix: string;
    stageTree: string;
    stageSanta: string;
    stageSnizhko: string;
    howKicker: string;
    howTitle: string;
    howLead: string;
    steps: { title: string; desc: string }[];
    scenariosKicker: string;
    scenariosTitle: string;
    scenariosLead: string;
    scenarioSelected: string;
    scenarioSelect: string;
    watchPreview: string;
    flipToVideo: string;
    flipToVideoReady: string;
    flipBack: string;
    flipFullscreen: string;
    flipLoadingVideo: string;
    flipNoVideoTitle: string;
    flipNoVideoDesc: string;
    flipUploadVideoBtn: string;
    manageScenariosBtn: string;
    heroesKicker: string;
    heroesTitle: string;
    heroesLead: string;
    heroesLimitMsg: (max: number) => string;
    heroesCounter: (count: number, max: number, extra: number, cur: string) => string;
    customHeroLabel: string;
    customHeroHint: string;
    customHeroPlaceholder: string;
    customHeroBadge: string;
    orderKicker: string;
    orderTitle: string;
    orderLead: string;
    formChildSection: string;
    formCustomerSection: string;
    labelChildName: string;
    phChildName: string;
    labelVocative: string;
    phVocative: string;
    hintVocative: string;
    labelAge: string;
    phAge: string;
    labelDream: string;
    phDream: string;
    optionalTag: string;
    labelGoodDeed: string;
    phGoodDeed: string;
    labelPhoto: string;
    uploadBtnText: string;
    uploadAddMore: string;
    uploadProcessing: string;
    uploadFormatHint: string;
    uploadRemove: string;
    photoLaterLabel: string;
    photoLaterNote: string;
    labelWishes: string;
    phWishes: string;
    labelEmail: string;
    labelContact: string;
    phContact: string;
    consentTextBefore: string;
    privacyLink: string;
    submitBtn: string;
    submittingBtn: string;
    summaryTitle: string;
    summaryScenarioLabel: string;
    summaryDurationLabel: string;
    summaryHeroesLabel: string;
    summaryNoHeroes: string;
    summaryIncluded: string;
    summaryDiscount: string;
    summaryTotalLabel: string;
    promoPlaceholder: string;
    promoApply: string;
    promoApplied: (pct: number) => string;
    promoInvalid: string;
    paymentTitle: string;
    paymentCountryLabel: string;
    paymentCountryUa: string;
    paymentCountryPl: string;
    paymentNote: string;
    paymentNoteUaDefault: string;
    paymentNotePlDefault: string;
    paymentBtnText: string;
    paymentBtnUa: string;
    paymentBtnUaKonvert: string;
    paymentBtnPl: string;
    paymentUaTabCard: string;
    paymentUaTabLink: string;
    paymentQrHint: string;
    paymentRequisitesTitle: string;
    paymentPrivatCardLabel: string;
    paymentBlikPhoneLabel: string;
    paymentBankAccountPlLabel: string;
    paymentTransferTitleLabel: string;
    paymentTransferTitleValue: (orderNo: string) => string;
    copyBtn: string;
    copiedBtn: string;
    floatingTgLabel: string;
    countdownLabel: string;
    countdownDaysShort: string;
    countdownHoursShort: string;
    countdownMinutesShort: string;
    countdownHolidayText: string;
    thankTitle: string;
    thankSub: string;
    thankPaymentReminderTitle: string;
    thankPaymentReminderText: (orderNo: string) => string;
    thankSendReceiptBtn: string;
    thankSendReceiptHint: string;
    thankReceiptPrefill: (orderNo: string, childName: string, total: number, currency: string) => string;
    thankNewOrder: string;
    thankOrderNo: string;
    thankChild: string;
    thankScenario: string;
    thankHeroes: string;
    thankTotal: string;
    thankContact: string;
    thankPayment: string;
    termsTitle: string;
    termsText: string;
    termsBadge: string;
    faqKicker: string;
    faqTitle: string;
    contactEmailLabel: string;
    contactHoursLabel: string;
    contactHoursVal: string;
    backToTop: string;
    adminLink: string;
    privacyModalTitle: string;
    privacyParagraphs: string[];
    privacyBullets: { bold: string; text: string }[];
    errors: {
      noHeroes: string;
      tooManyHeroes: (max: number) => string;
      childName: string;
      childVocative: string;
      childAge: string;
      goodDeed: string;
      childPhoto: string;
      childPhotoType: string;
      childPhotoSize: string;
      childPhotoLimit: (max: number) => string;
      customerEmail: string;
      customerContact: string;
      parentConsent: string;
      globalFormError: string;
      networkError: string;
    };
    faq: { q: string; a: string }[];
  }
> = {
  uk: {
    pageTitle: 'Лист із Нового року — Персональні відеопривітання для дітей',
    brandName: 'Лист із Нового року',
    navHow: 'Як це працює',
    navScenarios: 'Сценарії',
    navHeroes: 'Герої',
    navFaq: 'Питання',
    navOrder: 'Замовити',
    heroMetaAge: 'Для дітей 0–7 років',
    heroMetaTime: 'Готовність протягом дня',
    heroMetaDelivery: 'Пошта або Telegram',
    heroTitleLead: 'Лист із ',
    heroTitleAccent: 'Нового року',
    heroSubtitle: 'Персональне відеопривітання від казкового героя. Ваша дитина почує своє ім’я!',
    heroCta: 'Замовити привітання',
    heroPricePrefix: 'Вартість від',
    heroPriceSuffix: '1 герой у ціні',
    stageTree: 'Весела Ялинка',
    stageSanta: 'Дід Мороз із подарунками',
    stageSnizhko: 'Сніжко',
    howKicker: 'Просто та по-казковому',
    howTitle: 'Як це працює',
    howLead: 'Лише три кроки — і казковий герой звернеться до вашої дитини особисто на ім’я.',
    steps: [
      {
        title: 'Оберіть сценарій і героя',
        desc: 'Виберіть новорічну історію та від 1 до 3 улюблених казкових героїв або напишіть власного.',
      },
      {
        title: 'Розкажіть про дитину',
        desc: 'Вкажіть ім’я, добру справу за рік, мрію та додайте фото — герой щиро похвалить малюка.',
      },
      {
        title: 'Отримайте відео на пошту або в Telegram',
        desc: 'Протягом дня ми надішлемо готове посилання — вмикайте привітання на телефоні чи телевізорі.',
      },
    ],
    scenariosKicker: 'Крок 1',
    scenariosTitle: 'Оберіть сценарій привітання',
    scenariosLead: 'Кожна історія триває близько 5 хвилин, містить звернення на ім’я та показ фото дитини.',
    scenarioSelected: '✓ Обрано',
    scenarioSelect: 'Обрати сценарій',
    watchPreview: 'Дивитись приклад відео',
    flipToVideo: 'Перевернути · Приклад відео',
    flipToVideoReady: 'Перевернути · Дивитись відео',
    flipBack: 'До опису',
    flipFullscreen: 'На весь екран',
    flipLoadingVideo: 'Завантажуємо відео…',
    flipNoVideoTitle: 'Приклад відео скоро з’явиться',
    flipNoVideoDesc: 'Власник може завантажити короткий відеоприклад просто в адмін-панелі.',
    flipUploadVideoBtn: 'Завантажити відео в адмінці',
    manageScenariosBtn: 'Додати сценарій або відео',
    heroesKicker: 'Крок 2',
    heroesTitle: 'Хто привітає вашу дитину?',
    heroesLead: 'Оберіть від 1 до 3 казкових героїв. Перший герой уже входить у вартість сценарію.',
    heroesLimitMsg: (max) => `Можна обрати щонайбільше ${max} героїв. Зніміть одного, щоб обрати іншого.`,
    heroesCounter: (count, max, extra, cur) =>
      `Обрано героїв: ${count} із ${max} · перший у вартості, кожен додатковий +${extra} ${cur}`,
    customHeroLabel: 'Інший герой (напишіть)',
    customHeroHint: 'Якщо у дитини є особливий улюблений персонаж — впишіть його тут, і ми додамо його до замовлення.',
    customHeroPlaceholder: 'Наприклад: Добрий дракончик або Снігова фея',
    customHeroBadge: 'Свій герой',
    orderKicker: 'Крок 3',
    orderTitle: 'Розкажіть про дитину та оформіть замовлення',
    orderLead: 'Ми дбайливо використаємо ці деталі, щоб привітання вийшло справді теплим і щирим.',
    formChildSection: 'Про дитину',
    formCustomerSection: 'Дані замовника',
    labelChildName: 'Ім’я дитини',
    phChildName: 'Наприклад: Соломія або Максим',
    labelVocative: 'Ім’я в кличному відмінку',
    phVocative: 'Соломіє, Максиме',
    hintVocative: 'Як герой має звертатися: Соломіє, Максиме, Артемчику',
    labelAge: 'Вік дитини',
    phAge: 'Від 0 до 7',
    labelDream: 'Мрія або подарунок',
    phDream: 'Наприклад: конструктор, кошеня, ролики',
    optionalTag: '(необов’язково)',
    labelGoodDeed: 'Добра справа дитини за цей рік',
    phGoodDeed: 'Наприклад: навчився читати, допомагала мамі, подружилася з дітками в садочку, доглядає за песиком',
    labelPhoto: 'Фото дитини (до 5 фото)',
    uploadBtnText: 'Натисніть або перетягніть фото сюди (можна кілька)',
    uploadAddMore: 'Додати ще фото',
    uploadProcessing: 'Обробляємо фото…',
    uploadFormatHint: 'JPG, PNG або WebP до 25 МБ кожне (стискається автоматично) · від 1 до 5 фото',
    uploadRemove: 'Видалити',
    photoLaterLabel: 'Надішлю фото в Telegram або на пошту після замовлення (якщо файл завеликий або не завантажується)',
    photoLaterNote: 'Чудово! Просто оформіть замовлення, а фото надішліть нам у Telegram або на пошту разом із номером замовлення.',
    labelWishes: 'Побажання',
    phWishes: 'Наприклад: наголосити, що дитина дуже смілива, або згадати молодшого братика',
    labelEmail: 'Email',
    labelContact: 'Телефон або Telegram',
    phContact: '+380... або @username',
    consentTextBefore:
      'Я, як батько/мати (законний представник), надаю згоду на обробку даних і фото дитини виключно для створення відеопривітання та погоджуюся з ',
    privacyLink: 'Політикою конфіденційності',
    submitBtn: 'Оформити замовлення',
    submittingBtn: 'Надсилаємо замовлення…',
    summaryTitle: 'Ваше замовлення',
    summaryScenarioLabel: 'Сценарій',
    summaryDurationLabel: 'Тривалість',
    summaryHeroesLabel: 'Обрані герої',
    summaryNoHeroes: 'Оберіть хоча б 1 героя вище',
    summaryIncluded: 'у вартості',
    summaryDiscount: 'Знижка за промокодом',
    summaryTotalLabel: 'До сплати',
    promoPlaceholder: 'Промокод',
    promoApply: 'Застосувати',
    promoApplied: (pct) => `Промокод застосовано (-${pct}%)`,
    promoInvalid: 'Промокод не знайдено',
    paymentTitle: 'Спосіб оплати',
    paymentCountryLabel: 'Оберіть країну для оплати:',
    paymentCountryUa: 'Україна · ПриватБанк',
    paymentCountryPl: 'Польща · mBank / BLIK',
    paymentNote: 'Реквізити для оплати з’являться одразу після оформлення замовлення.',
    paymentNoteUaDefault: 'Оплата на ПриватБанк — номер картки або посилання для швидкої оплати з’являться одразу після оформлення замовлення.',
    paymentNotePlDefault: 'Швидка оплата BLIK na telefon (mBank) — номер для переказу та кнопка копіювання з’являться одразу після оформлення замовлення.',
    paymentBtnText: 'Перейти до оплати',
    paymentBtnUa: 'Оплатити через ПриватБанк',
    paymentBtnUaKonvert: 'Відкрити Конверт Приват24',
    paymentBtnPl: 'Оплатити через mBank',
    paymentUaTabCard: 'На картку',
    paymentUaTabLink: 'Конверт / QR',
    paymentQrHint: 'Скануйте камерою або у додатку Приват24',
    paymentRequisitesTitle: 'Реквізити для швидкої оплати',
    paymentPrivatCardLabel: 'Картка ПриватБанку',
    paymentBlikPhoneLabel: 'BLIK na telefon (mBank)',
    paymentBankAccountPlLabel: 'Номер рахунку mBank',
    paymentTransferTitleLabel: 'Призначення / коментар переказу',
    paymentTransferTitleValue: (orderNo) => `Замовлення ${orderNo}`,
    copyBtn: 'Скопіювати',
    copiedBtn: 'Скопійовано!',
    floatingTgLabel: 'Написати в Telegram',
    countdownLabel: 'До Нового року:',
    countdownDaysShort: 'дн.',
    countdownHoursShort: 'год.',
    countdownMinutesShort: 'хв.',
    countdownHolidayText: 'З Новим роком!',
    thankTitle: 'Дякуємо! Замовлення прийнято',
    thankSub:
      'Ваше замовлення успішно збережено. Оплатіть його за реквізитами нижче та вкажіть номер замовлення або надішліть чек у Telegram — ми одразу розпочнемо створення відео.',
    thankPaymentReminderTitle: 'Важливо для швидкого старту:',
    thankPaymentReminderText: (orderNo) =>
      `Обов’язково вкажіть номер замовлення ${orderNo} у коментарі до переказу або надішліть скриншот оплати в Telegram — так ми одразу побачимо ваш платіж і почнемо створювати відео.`,
    thankSendReceiptBtn: 'Надіслати чек про оплату в Telegram',
    thankSendReceiptHint: 'Відкриє чат з уже заповненим номером замовлення — залишиться лише прикріпити скриншот',
    thankReceiptPrefill: (orderNo, childName, total, currency) =>
      `Вітаю! Оплатив(ла) замовлення ${orderNo} для ${childName} (${total} ${currency}). Надсилаю скриншот оплати 🎄`,
    thankNewOrder: 'Оформити ще одне привітання',
    thankOrderNo: 'Номер замовлення',
    thankChild: 'Для дитини',
    thankScenario: 'Сценарій',
    thankHeroes: 'Герої',
    thankTotal: 'Сума до сплати',
    thankContact: 'Контакти',
    thankPayment: 'Оплата',
    termsTitle: 'Терміни виготовлення та доставки',
    termsText:
      'Відео готується протягом дня з моменту оплати замовлення. Готове посилання для перегляду та завантаження надходить на вашу електронну пошту або в Telegram.',
    termsBadge: 'Протягом дня',
    faqKicker: 'Відповіді для батьків',
    faqTitle: 'Часті запитання',
    contactEmailLabel: 'Електронна пошта',
    contactHoursLabel: 'Графік відповідей',
    contactHoursVal: 'Щодня, 09:00–21:00',
    backToTop: 'На початок',
    adminLink: 'Адмін-панель / CRM',
    privacyModalTitle: 'Політика конфіденційності',
    privacyParagraphs: [
      'Ми з великою повагою та відповідальністю ставимося до приватності вашої родини та безпеки даних дитини.',
      'Якщо у вас виникли запитання щодо обробки даних, напишіть нам на пошту або в Telegram, вказані в розділі контактів.',
    ],
    privacyBullets: [
      {
        bold: 'Які дані ми збираємо:',
        text: 'ім’я та вік дитини, добру справу, побажання, фотографію дитини, а також контактні дані батьків (email, телефон або Telegram).',
      },
      {
        bold: 'Мета використання:',
        text: 'усі матеріали використовуються виключно для створення персонального новорічного відеопривітання та зв’язку щодо замовлення.',
      },
      {
        bold: 'Зберігання та видалення:',
        text: 'ми не передаємо фото чи дані третім особам і не публікуємо їх у соцмережах. Після отримання відео ви можете в будь-який момент попросити видалити фотографію — ми зробимо це протягом 24 годин.',
      },
      {
        bold: 'Згода батьків:',
        text: 'замовлення оформлюється лише батьками або законними представниками дитини.',
      },
    ],
    errors: {
      noHeroes: 'Оберіть хоча б 1 героя або впишіть власного в полі «Інший герой».',
      tooManyHeroes: (max) => `Обрано забагато героїв (максимум ${max}). Приберіть одного героя.`,
      childName: 'Вкажіть ім’я дитини.',
      childVocative: 'Вкажіть ім’я в кличному відмінку (наприклад: Соломіє, Максиме).',
      childAge: 'Вкажіть вік дитини (число від 0 до 12).',
      goodDeed: 'Розкажіть хоча б кількома словами про добру справу дитини.',
      childPhoto: 'Завантажте хоча б 1 фото дитини або поставте галочку нижче, щоб надіслати фото в Telegram / на пошту.',
      childPhotoType: 'Підтримуються JPG, PNG або WebP. Якщо у вас інший формат (наприклад, HEIC з iPhone) — поставте галочку нижче й надішліть фото в Telegram.',
      childPhotoSize: 'Розмір фото перевищує 25 МБ. Поставте галочку нижче — ви зможете надіслати фото прямо в Telegram.',
      childPhotoLimit: (max) => `Можна завантажити щонайбільше ${max} фото на одне замовлення.`,
      customerEmail: 'Введіть коректну електронну адресу (наприклад: name@example.com).',
      customerContact: 'Вкажіть номер телефону або нік у Telegram для зв’язку.',
      parentConsent: 'Потрібна згода батька/матері на обробку даних дитини.',
      globalFormError: 'Будь ласка, перевірте виділені поля форми.',
      networkError: 'Не вдалося зберегти замовлення. Спробуйте ще раз або напишіть нам у Telegram.',
    },
    faq: [
      {
        q: 'Як саме дитина почує своє ім’я та побачить фото?',
        a: 'У відео казковий герой кілька разів звертається до дитини саме в тій формі імені, яку ви вказали в кличному відмінку, хвалить за добру справу та показує завантажене фото на чарівній листівці або екрані.',
      },
      {
        q: 'Скільки триває відео і в якій якості воно прийде?',
        a: 'Тривалість привітання — близько 5 хвилин. Відео надходить у високій якості Full HD (MP4), тому його зручно дивитися як на телефоні чи планшеті, так і на великому телевізорі.',
      },
      {
        q: 'Чи безпечно надсилати фото дитини?',
        a: 'Так. Фотографія використовується лише для вашого особистого відео, ніде не публікується та не передається третім особам. За вашим запитом ми видаляємо всі вихідні файли одразу після доставки відео.',
      },
      {
        q: 'Коли і як відбувається оплата?',
        a: 'Оплата здійснюється одразу під час оформлення замовлення — готовий сценарій уже чекає на вашу дитину, і ми беремося за створення відео одразу після отримання оплати. Для України доступний переказ на картку ПриватБанку або Конверт Приват24 (за посиланням чи QR-кодом), а для Польщі — швидкий переказ BLIK na telefon. У коментарі до переказу вкажіть номер замовлення або надішліть скриншот оплати в Telegram — так ваше привітання миттєво піде в роботу.',
      },
      {
        q: 'У мене двоє дітей — чи можна привітати їх в одному відео?',
        a: 'Так, звісно! Вкажіть обидва імені в полі замовлення та напишіть про це в побажаннях — ми підкажемо найкращий варіант, щоб кожна дитина отримала свою порцію уваги й дива.',
      },
    ],
  },
  ru: {
    pageTitle: 'Письмо из Нового года — Персональные видеопоздравления для детей',
    brandName: 'Письмо из Нового года',
    navHow: 'Как это работает',
    navScenarios: 'Сценарии',
    navHeroes: 'Герои',
    navFaq: 'Вопросы',
    navOrder: 'Заказать',
    heroMetaAge: 'Для детей 0–7 лет',
    heroMetaTime: 'Готовность в течение дня',
    heroMetaDelivery: 'Почта или Telegram',
    heroTitleLead: 'Письмо из ',
    heroTitleAccent: 'Нового года',
    heroSubtitle: 'Персональное видеопоздравление от сказочного героя. Ваш ребёнок услышит своё имя!',
    heroCta: 'Заказать поздравление',
    heroPricePrefix: 'Стоимость от',
    heroPriceSuffix: '1 герой в цене',
    stageTree: 'Весёлая Ёлочка',
    stageSanta: 'Дед Мороз с подарками',
    stageSnizhko: 'Снежко',
    howKicker: 'Просто и по-сказочному',
    howTitle: 'Как это работает',
    howLead: 'Всего три шага — и сказочный герой обратится к вашему ребёнку лично по имени.',
    steps: [
      {
        title: 'Выберите сценарий и героя',
        desc: 'Выберите новогоднюю историю и от 1 до 3 любимых сказочных героев или впишите своего.',
      },
      {
        title: 'Расскажите о ребёнке',
        desc: 'Укажите имя, доброе дело за год, мечту и добавьте фото — герой искренне похвалит малыша.',
      },
      {
        title: 'Получите видео на почту или в Telegram',
        desc: 'В течение дня мы пришлём готовую ссылку — включайте поздравление на телефоне или телевизоре.',
      },
    ],
    scenariosKicker: 'Шаг 1',
    scenariosTitle: 'Выберите сценарий поздравления',
    scenariosLead: 'Каждая история длится около 5 минут, включает обращение по имени и показ фото ребёнка.',
    scenarioSelected: '✓ Выбрано',
    scenarioSelect: 'Выбрать сценарий',
    watchPreview: 'Смотреть пример видео',
    flipToVideo: 'Перевернуть · Пример видео',
    flipToVideoReady: 'Перевернуть · Смотреть видео',
    flipBack: 'К описанию',
    flipFullscreen: 'На весь экран',
    flipLoadingVideo: 'Загружаем видео…',
    flipNoVideoTitle: 'Пример видео скоро появится',
    flipNoVideoDesc: 'Владелец может загрузить видеопример прямо в админ-панели.',
    flipUploadVideoBtn: 'Загрузить видео в админке',
    manageScenariosBtn: 'Добавить сценарий или видео',
    heroesKicker: 'Шаг 2',
    heroesTitle: 'Кто поздравит вашего ребёнка?',
    heroesLead: 'Выберите от 1 до 3 сказочных героев. Первый герой уже входит в стоимость сценария.',
    heroesLimitMsg: (max) => `Можно выбрать не больше ${max} героев. Снимите одного, чтобы выбрать другого.`,
    heroesCounter: (count, max, extra, cur) =>
      `Выбрано героев: ${count} из ${max} · первый в стоимости, каждый дополнительный +${extra} ${cur}`,
    customHeroLabel: 'Другой герой (напишите)',
    customHeroHint: 'Если у ребёнка есть особенный любимый персонаж — впишите его сюда, и мы добавим его в заказ.',
    customHeroPlaceholder: 'Например: Добрый дракончик или Снежная фея',
    customHeroBadge: 'Свой герой',
    orderKicker: 'Шаг 3',
    orderTitle: 'Расскажите о ребёнке и оформите заказ',
    orderLead: 'Мы бережно используем эти детали, чтобы поздравление получилось по-настоящему тёплым и искренним.',
    formChildSection: 'О ребёнке',
    formCustomerSection: 'Данные заказчика',
    labelChildName: 'Имя ребёнка',
    phChildName: 'Например: Соломия или Максим',
    labelVocative: 'Имя в ласковом / звательном обращении',
    phVocative: 'Соломіє, Максиме / Сонечка, Максимка',
    hintVocative: 'Как герой должен обращаться к ребёнку в видео',
    labelAge: 'Возраст ребёнка',
    phAge: 'От 0 до 7',
    labelDream: 'Мечта или подарок',
    phDream: 'Например: конструктор, котёнок, ролики',
    optionalTag: '(необязательно)',
    labelGoodDeed: 'Доброе дело ребёнка за этот год',
    phGoodDeed: 'Например: научился читать, помогала маме, подружилась с ребятами в садике, заботится о собаке',
    labelPhoto: 'Фото ребёнка (до 5 фото)',
    uploadBtnText: 'Нажмите или перетащите фото сюда (можно несколько)',
    uploadAddMore: 'Добавить ещё фото',
    uploadProcessing: 'Обрабатываем фото…',
    uploadFormatHint: 'JPG, PNG или WebP до 25 МБ каждое (сжимается автоматически) · от 1 до 5 фото',
    uploadRemove: 'Удалить',
    photoLaterLabel: 'Отправлю фото в Telegram или на почту после заказа (если файл слишком большой или не загружается)',
    photoLaterNote: 'Отлично! Просто оформите заказ, а фото отправьте нам в Telegram или на почту вместе с номером заказа.',
    labelWishes: 'Пожелания',
    phWishes: 'Например: подчеркнуть, что ребёнок очень смелый, или упомянуть младшего братика',
    labelEmail: 'Email',
    labelContact: 'Телефон или Telegram',
    phContact: '+380... или @username',
    consentTextBefore:
      'Я, как родитель (законный представитель), даю согласие на обработку данных и фото ребёнка исключительно для создания видеопоздравления и соглашаюсь с ',
    privacyLink: 'Политикой конфиденциальности',
    submitBtn: 'Оформить заказ',
    submittingBtn: 'Отправляем заказ…',
    summaryTitle: 'Ваш заказ',
    summaryScenarioLabel: 'Сценарий',
    summaryDurationLabel: 'Длительность',
    summaryHeroesLabel: 'Выбранные герои',
    summaryNoHeroes: 'Выберите хотя бы 1 героя выше',
    summaryIncluded: 'в стоимости',
    summaryDiscount: 'Скидка по промокоду',
    summaryTotalLabel: 'К оплате',
    promoPlaceholder: 'Промокод',
    promoApply: 'Применить',
    promoApplied: (pct) => `Промокод применён (-${pct}%)`,
    promoInvalid: 'Промокод не найден',
    paymentTitle: 'Способ оплаты',
    paymentCountryLabel: 'Выберите страну для оплаты:',
    paymentCountryUa: 'Украина · ПриватБанк',
    paymentCountryPl: 'Польша · mBank / BLIK',
    paymentNote: 'Реквизиты для оплаты появятся сразу после оформления заказа.',
    paymentNoteUaDefault: 'Оплата на ПриватБанк — номер карты или ссылка для быстрой оплаты появятся сразу после оформления заказа.',
    paymentNotePlDefault: 'Быстрая оплата BLIK na telefon (mBank) — номер для перевода и кнопка копирования появятся сразу после оформления заказа.',
    paymentBtnText: 'Перейти к оплате',
    paymentBtnUa: 'Оплатить через ПриватБанк',
    paymentBtnUaKonvert: 'Открыть Конверт Приват24',
    paymentBtnPl: 'Оплатить через mBank',
    paymentUaTabCard: 'На карту',
    paymentUaTabLink: 'Конверт / QR',
    paymentQrHint: 'Сканируйте камерой или в приложении Приват24',
    paymentRequisitesTitle: 'Реквизиты для быстрой оплаты',
    paymentPrivatCardLabel: 'Карта ПриватБанка',
    paymentBlikPhoneLabel: 'BLIK na telefon (mBank)',
    paymentBankAccountPlLabel: 'Номер счёта mBank',
    paymentTransferTitleLabel: 'Комментарий / тема перевода',
    paymentTransferTitleValue: (orderNo) => `Заказ ${orderNo}`,
    copyBtn: 'Скопировать',
    copiedBtn: 'Скопировано!',
    floatingTgLabel: 'Написать в Telegram',
    countdownLabel: 'До Нового года:',
    countdownDaysShort: 'дн.',
    countdownHoursShort: 'ч.',
    countdownMinutesShort: 'мин.',
    countdownHolidayText: 'С Новым годом!',
    thankTitle: 'Спасибо! Заказ принят',
    thankSub:
      'Ваш заказ успешно сохранён. Оплатите его по реквизитам ниже и укажите номер заказа или отправьте чек в Telegram — мы сразу приступим к созданию видео.',
    thankPaymentReminderTitle: 'Важно для быстрого старта:',
    thankPaymentReminderText: (orderNo) =>
      `Обязательно укажите номер заказа ${orderNo} в комментарии к переводу или отправьте скриншот оплаты в Telegram — так мы сразу увидим ваш платёж и начнём делать видео.`,
    thankSendReceiptBtn: 'Отправить чек оплаты в Telegram',
    thankSendReceiptHint: 'Откроет чат с уже готовым номером заказа — останется только прикрепить скриншот',
    thankReceiptPrefill: (orderNo, childName, total, currency) =>
      `Здравствуйте! Оплатил(а) заказ ${orderNo} для ${childName} (${total} ${currency}). Отправляю скриншот оплаты 🎄`,
    thankNewOrder: 'Оформить ещё одно поздравление',
    thankOrderNo: 'Номер заказа',
    thankChild: 'Для ребёнка',
    thankScenario: 'Сценарий',
    thankHeroes: 'Герои',
    thankTotal: 'Сумма к оплате',
    thankContact: 'Контакты',
    thankPayment: 'Оплата',
    termsTitle: 'Сроки изготовления и доставки',
    termsText:
      'Видео готовится в течение дня с момента оплаты заказа. Готовая ссылка для просмотра и скачивания приходит на вашу почту или в Telegram.',
    termsBadge: 'В течение дня',
    faqKicker: 'Ответы для родителей',
    faqTitle: 'Частые вопросы',
    contactEmailLabel: 'Электронная почта',
    contactHoursLabel: 'Время ответов',
    contactHoursVal: 'Ежедневно, 09:00–21:00',
    backToTop: 'Наверх',
    adminLink: 'Админ-панель / CRM',
    privacyModalTitle: 'Политика конфиденциальности',
    privacyParagraphs: [
      'Мы с большим уважением и ответственностью относимся к приватности вашей семьи и безопасности данных ребёнка.',
      'Если у вас есть вопросы об обработке данных, напишите нам на почту или в Telegram, указанные в разделе контактов.',
    ],
    privacyBullets: [
      {
        bold: 'Какие данные мы собираем:',
        text: 'имя и возраст ребёнка, доброе дело, пожелания, фотографию ребёнка, а также контакты родителя (email, телефон или Telegram).',
      },
      {
        bold: 'Цель использования:',
        text: 'все материалы используются исключительно для создания персонального новогоднего видеопоздравления и связи по заказу.',
      },
      {
        bold: 'Хранение и удаление:',
        text: 'мы не передаём фото и данные третьим лицам и не публикуем их в соцсетях. После получения видео вы можете в любой момент запросить удаление фотографии — мы сделаем это в течение 24 часов.',
      },
      {
        bold: 'Согласие родителей:',
        text: 'заказ оформляется только родителями или законными представителями ребёнка.',
      },
    ],
    errors: {
      noHeroes: 'Выберите хотя бы 1 героя или впишите своего в поле «Другой герой».',
      tooManyHeroes: (max) => `Выбрано слишком много героев (максимум ${max}). Снимите одного героя.`,
      childName: 'Укажите имя ребёнка.',
      childVocative: 'Укажите, как герой должен обращаться к ребёнку.',
      childAge: 'Укажите возраст ребёнка (число от 0 до 12).',
      goodDeed: 'Расскажите хотя бы в нескольких словах о добром деле ребёнка.',
      childPhoto: 'Загрузите хотя бы 1 фото ребёнка или отметьте галочку ниже, чтобы отправить фото в Telegram / на почту.',
      childPhotoType: 'Поддерживаются JPG, PNG или WebP. Если у вас другой формат (например, HEIC с iPhone) — отметьте галочку ниже и отправьте фото в Telegram.',
      childPhotoSize: 'Размер фото превышает 25 МБ. Отметьте галочку ниже — вы сможете прислать фото прямо в Telegram.',
      childPhotoLimit: (max) => `Можно загрузить максимум ${max} фото в один заказ.`,
      customerEmail: 'Введите корректный email (например: name@example.com).',
      customerContact: 'Укажите номер телефона или ник в Telegram для связи.',
      parentConsent: 'Необходимо согласие родителя на обработку данных ребёнка.',
      globalFormError: 'Пожалуйста, проверьте выделенные поля формы.',
      networkError: 'Не удалось сохранить заказ. Попробуйте ещё раз или напишите нам в Telegram.',
    },
    faq: [
      {
        q: 'Как именно ребёнок услышит своё имя и увидит фото?',
        a: 'В видео сказочный герой несколько раз обращается к ребёнку именно так, как вы указали в форме, хвалит за доброе дело и показывает загруженное фото на волшебной открытке.',
      },
      {
        q: 'Сколько длится видео и в каком качестве оно придёт?',
        a: 'Длительность поздравления — около 5 минут. Видео приходит в высоком качестве Full HD (MP4), его удобно смотреть на телефоне, планшете или большом телевизоре.',
      },
      {
        q: 'Безопасно ли отправлять фото ребёнка?',
        a: 'Да. Фотография используется только для вашего личного видео, нигде не публикуется и не передаётся третьим лицам. По вашему запросу мы удаляем исходники сразу после доставки видео.',
      },
      {
        q: 'Когда и как происходит оплата?',
        a: 'Оплата производится сразу при оформлении заказа — готовый сценарий уже ждёт вашего ребёнка, и мы приступаем к созданию видео сразу после получения оплаты. Для Украины доступен перевод на карту ПриватБанка или Конверт Приват24 (по ссылке или QR-коду), а для Польши — быстрый перевод BLIK na telefon. Укажите номер заказа в комментарии к переводу или отправьте скриншот оплаты в Telegram — так ваше поздравление мгновенно уйдёт в работу.',
      },
      {
        q: 'У меня двое детей — можно ли поздравить их в одном видео?',
        a: 'Да, конечно! Укажите оба имени в форме и напишите об этом в пожеланиях — мы подскажем лучший вариант, чтобы каждый ребёнок получил свою порцию внимания и чуда.',
      },
    ],
  },
};
