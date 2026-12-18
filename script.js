const APP_BUILD_VERSION = "2026-09-18.1";
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
}
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("#appBuildVersion, #appBuildVersionMenu").forEach((el) => {
    el.textContent = `Version ${APP_BUILD_VERSION}`;
  });
});

let allClients = [];
let products = [];
let prenetClients = [];
let tariffConfig = { ...(window.TARIF_CONFIG || {}) };
let localStatsData = {};
let clientArticleStats360 = { available: false, sourceFile: "", updatedAt: "", byClient: {} };
let commercialStatsRowsCache = null;
let clientArticleStatsLoadPromise = null;
let clientArticleStatsLoadError = "";
let prenetDataMeta = { updatedAt: "" };
let secureDataLoaded = false;
let promotionsRefreshInProgress = false;
let lastPromotionsRefreshAt = 0;
let promotionsAutoRefreshTimer = null;
const initialBacklogItems = window.RELIQUATS_DATA?.items || [];

let selectedClient = null;
let selectedClient360 = null;
let selectedStatsClient = null;
let selectedStatsClients = [];
let selectedQuoteClient = null;
let quoteCustomerMode = "client";
let selectedSampleClient = null;
let selectedPrenetClient = null;
let selectedAdminPrenetClient = null;
let selectedAdminPrenetRefs = [];
let adminPrenetSortField = null; // "quantity" | "price" | null (tri par defaut : commercial/client/reference)
let adminPrenetSortDirection = "asc"; // "asc" | "desc"
let adminPurchaseCatalog = []; // [{ref, designation, sellingPrice}]
let adminPurchaseLastDiff = null; // { date, previousDate, rows: [...], summary: {...} }
let adminPurchaseHistoryDates = [];
let adminPurchaseLoaded = false;
let adminPurchaseImporting = false;
let adminPurchaseSortField = null; // "sellingPrice" | "newPa" | "gap" | "margin" | null
let adminPurchaseSortDirection = "asc";
let adminPurchaseStatusFilter = ""; // "" | "hausse" | "baisse" | "stable" | "nouveau" | "rupture" | "margeFaible"
let adminRuptureLastDiff = null; // { date, previousDate, rows: [...], retours: [...], summary: {...} }
let adminRuptureLoaded = false;
let adminRuptureImporting = false;
let adminRuptureSortField = null; // "returnDate" | "week" | null
let adminRuptureSortDirection = "asc";
let adminRuptureStatusFilter = ""; // "" | "nouveau" | "repousse" | "ameliore" | "toujours" | "sansDate"
let adminRuptureOpenHistoryRef = null;
let adminRuptureHistoryCache = {}; // ref -> entries[]
let adminRuptureRetourOpenRef = null;
let adminStockLastDiff = null; // { date, previousDate, rows: [...], disparus: [...], summary: {...} }
let adminStockLoaded = false;
let adminStockImporting = false;
let adminStockSortField = null; // "qty" | null
let adminStockSortDirection = "asc";
let adminStockStatusFilter = ""; // "" | "nouveau" | "hausse" | "baisse" | "stable"
let adminStockOpenHistoryRef = null;
let adminStockHistoryCache = {}; // ref -> entries[]
let stockAlertThresholds = []; // [{ ref, designation, minQty }] - seuils de surveillance stock, stockes localement
let stockAlertSelectedProduct = null;
let adminOrderSelectedClient = null;
let adminOrderLineItems = [];
let activeAdminHistoryOrderId = null;
let currentAdminOrderDraftId = null;
let lines = [];
let currentOrderDraftId = null;
let quoteLineItems = [];
let selectedOffrePrixClient = null;
let offrePrixCustomerMode = "client";
let offrePrixAutoEmail = "";
let offrePrixLineItems = [];
let offrePrixImporting = false;
let priceOffers = [];
let priceOffersLoaded = false;
let editingOfferId = null;
let offrePrixIdGenerated = false;
let sampleLineItems = [];
let expenseLineItems = [];
let executiveExpenseLineItems = [];
let activeExpenseDraftId = null;
let activeExecutiveExpenseDraftId = null;
let currentUser = null;
let visibleClients = [];
let activeHistoryOrderId = null;
let selectedNotesClient = null;
let editingNoteId = null;
let notesHistoryMode = "client";
let dashboardStatsOverride = null;
let dashboardStatsLoading = false;
let dashboardStatsLoadPromise = null;
let voiceRecognition = null;
let voiceNoteListening = false;
let selectedTariff = null;
let activeDashboardSector = null;
let currentSessionToken = "";
let backlogItemsCache = Array.isArray(initialBacklogItems) ? initialBacklogItems : [];
let selectedTourCodes = new Set();
let tourMapInstance = null;
let tourMarkersLayer = null;
let tourRouteLayer = null;
let tourUserLocationLayer = null;
let tourMarkerByCode = new Map();
let tourMarkerNameByCode = new Map();
const TOUR_MARKER_LABEL_ZOOM = 13;
let tourUserLocation = null;
let tourLocationWatchId = null;
let tourFollowUserLocation = false;
let driveAutoRefreshTimer = null;
let selectedPromotionClient = null;
let selectedTarifClient = null;
let currentPreviewExternalUrl = "";
let loginProgressTimer = null;
let loginProgressValue = 0;
let loginProgressTarget = 0;
const sessionStorageKey = "orderEntryUser";
const rememberedSessionKey = "schullerRememberedSession";
// Ancien nom du commercial du Secteur 7 : jamais affiche, ni depuis le serveur ni depuis les donnees deja en cache sur l'appareil.
const LEGACY_SECTOR7_NAME_PATTERN = /Guy[\s.\-_]*Sylvestre|Sylvestre[\s.\-_]*Guy|\bG(?:\.\s*|\s+)Sylvestre\b(?![@.\w])/gi;
function scrubLegacySectorNames(text) {
  return String(text).replace(LEGACY_SECTOR7_NAME_PATTERN, "Secteur 7");
}
(function scrubLegacySectorNamesInStorage() {
  [window.localStorage, window.sessionStorage].forEach((store) => {
    try {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        const value = store.getItem(key);
        if (!value || !/sylvestre/i.test(value)) continue;
        const cleaned = scrubLegacySectorNames(value);
        if (cleaned !== value) store.setItem(key, cleaned);
      }
    } catch (error) {
      // Stockage indisponible (navigation privee) : rien a nettoyer.
    }
  });
})();
const adminResetKey = "schullerAdminResetAt";
const savedToursStorageKey = "schullerSavedTours";
const displayModeStorageKey = "schullerDisplayMode";
const themeStorageKey = "schullerTheme";
const secureDataCachePrefix = "schullerSecureDataCache:";
const secureDataCacheMaxAgeMs = 7 * 24 * 60 * 60 * 1000;
const dashboardStatsCacheKey = "schullerDashboardStatsCache";
const dashboardStatsCacheMaxAgeMs = 30 * 24 * 60 * 60 * 1000;
const driveAutoRefreshMs = 10 * 60 * 1000;
const localAdminToken = "local-admin";
const tutorialProgressStorageKey = "schullerTutorialProgress";
const backlogDoneStorageKey = "schullerBacklogDone";
const backlogHiddenStorageKey = "schullerBacklogHidden";
const quoteHistoryStorageKey = "schullerQuoteHistory";
const sampleHistoryStorageKey = "schullerSampleHistory";
const expenseDraftStorageKey = "schullerExpenseDrafts";
const executiveExpenseDraftStorageKey = "schullerExecutiveExpenseDraft";
const prospectionLocalStorageKey = "schullerProspectionFollowup";
const prospectionDismissedStorageKey = "schullerProspectionDismissed";
const orderDraftStorageKey = "schullerOrderDraft";
const stockAlertThresholdsStorageKey = "schullerStockAlertThresholds";
const prospectionReminderStorageKey = "schullerProspectionReminderSeen";
const promotionHistoryStorageKey = "schullerPromotionHistory";
let deliveryOrderHistory = [];
let deliveryOrderHistoryLoaded = false;
let antiErosionRequests = [];
let antiErosionSelectedClient = "";
let antiErosionSelectedProduct = null;
let antiErosionLoaded = false;

const formatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});
const wholeCurrencyFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});
const expenseTypes = ["HOTEL", "REPAS SOIR", "REPAS MIDI", "INVITATION CLIENT", "PARKING", "CARBURANT", "DIVERS"];
const executiveExpenseTypes = ["REPAS", "HOTEL", "CARBURANT", "PEAGE", "PARKING", "TRAIN", "AVION", "TAXI", "FOURNITURES", "INVITATION CLIENT", "DIVERS"];
const expenseLunchLimit = 20;
const expenseDinnerLimit = 20;
const expenseHotelDinnerLimit = 115;
const schullerOperationsEmail = "france@schuller.eu";
const schullerCommercialRequestEmail = "flogilet44@gmail.com";
const purecreaAdminSectors = ["Secteur 20", "Secteur 21", "Secteur 22", "Secteur 23", "Secteur 24", "Secteur 25", "Secteur 26"];
const adminCommercials = [
  { id: "agilet", name: "Alain Gilet", sectors: ["Secteur 1"] },
  { id: "arey", name: "Alain Rey", sectors: ["Secteur 2"] },
  { id: "ployer", name: "Pierre Loyer", sectors: ["Secteur 3", "Secteur 5A"] },
  { id: "bollagnon", name: "Bruno Ollagnon", sectors: ["Secteur 4", "Secteur 4A"] },
  { id: "msoubiran", name: "Matthieu Soubiran", sectors: ["Secteur 5"] },
  { id: "rlambert", name: "Rémi Lambert", sectors: ["Secteur 6"] },
  { id: "gsylvestre", name: "Secteur 7", sectors: ["Secteur 7"] },
  { id: "secteur 8", name: "Secteur 8", sectors: ["Secteur 8"] },
  { id: "flo", name: "Secteur 9", sectors: ["Secteur 9"] },
  { id: "purecrea", name: "Purecrea", sectors: ["Purecrea"], revenueSectors: purecreaAdminSectors, objectiveSectors: ["Purecrea"] },
  { id: "belgique", name: "Belgique", sectors: ["Belgique"], revenueSectors: ["Belgique"], objectiveSectors: ["Belgique"] },
];

const knownUserProfiles = [
  ...adminCommercials,
  { id: "admin", name: "Administrateur", sectors: [], role: "admin" },
];

const prospectionStatusOptions = {
  to_call: "À appeler",
  callback: "À relancer",
  no_answer: "Pas de réponse",
  done: "Rappel fait",
  interested: "Intéressé",
  not_interested: "Pas intéressé",
  wrong_number: "Numéro faux",
};

const completedProspectionStatuses = new Set(["done", "interested", "not_interested", "wrong_number"]);
const prospectionSectorList = [...new Set(adminCommercials.flatMap((commercial) => commercial.sectors || []))];

function resolveUserForSector(sector) {
  if (!sector) return null;
  const target = normalize(sector);
  return adminCommercials.find((commercial) => (commercial.sectors || []).some((item) => normalize(item) === target)) || null;
}

function getIsoWeekKey(date = new Date()) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNumber = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNumber + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const firstDayNumber = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNumber + 3);
  const week = 1 + Math.round((target - firstThursday) / (7 * 86400000));
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
const initialProspectionRows = [
  ["Grusson Matériaux", "59100", "ROUBAIX", "0320758834", "Secteur 5 + 5A", "msoubiran", "Matthieu Soubiran", ""],
  ["Durand Matériaux", "62350", "BUSNES", "0321275361", "Secteur 5 + 5A", "msoubiran", "Matthieu Soubiran", ""],
  ["Agymat", "59115", "LEERS", "0366721498", "Secteur 5 + 5A", "msoubiran", "Matthieu Soubiran", ""],
  ["Sotimat", "30260", "QUISSAC", "0466777608", "Secteur 2", "arey", "Alain Rey", ""],
  ["2G Matériaux", "31130", "BALMA", "0537115040", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["Lanvers Matériaux", "74140", "NERNIER", "0450728225", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["Mister Matériaux", "69002", "LYON", "0535542760", "Secteur 6", "rlambert", "Rémi Lambert", ""],
  ["GLC Matériaux", "04300", "FORCALQUIER", "0492730321", "Secteur 2", "arey", "Alain Rey", ""],
  ["Pommier Bricomat", "39260", "MOIRANS-EN-MONTAGNÉE", "0345165212", "Secteur 6", "rlambert", "Rémi Lambert", ""],
  ["Quincallerie St Jean ETS Pommez", "97170", "PETIT-BOURG", "0590861718", "Secteur 7", "gsylvestre", "Secteur 7", "Hors table force de vente, secteur repris du fichier prospect."],
  ["ECO - LOGIC Matériaux", "82000", "MONTAUBAN", "0563673816", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["Aditec Normandie", "76300", "SOTTEVILLE LES ROUEN", "0278260384", "Secteur 5A", "ployer", "Pierre Loyer", "Secteur confirmé manuellement : 005A."],
  ["BH Matériaux", "82110", "LAUZERTE", "0563953908", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["Auitaine Bois coffrage", "33185", "LE HAILLAN", "0556344828", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["BML MAT", "69930", "SAINT LAURENT DE CHAMOUSSET", "0478486857", "Secteur 6", "rlambert", "Rémi Lambert", ""],
  ["LAFFORGUE", "31100", "TOULOUSE", "0533003330", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["CATMAT", "66200", "ELNE", "0494040404", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["COSTAZ PERES ET FILS", "74380", "NANGY", "0450369926", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["ENDUIT 34", "34440", "COLOMBIERS", "0981147470", "Secteur 2", "arey", "Alain Rey", ""],
  ["D C A Groupe", "93160", "NOISY LE GRAND", "0143040022", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["ITS 95", "95500", "LE THILLAY", "0186220308", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["LIBOURNE MATERIAUX", "33500", "ARVEYRES", "0557847809", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["NOVAMAT Bois Couverture", "74200", "THONON LES BAINS", "0450263352", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["D A N S MATERIAUX TP", "33700", "MERIGNAC", "0556478618", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["ALPESMAT", "38530", "PONTCHARA", "0458474949", "Secteur 6", "rlambert", "Rémi Lambert", ""],
  ["TGV MATERIAUX", "93190", "LIVRY - GARGAN", "0181210210", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["OPC CONCEPT 89", "89100", "SENS", "0659115267", "Secteur 6", "rlambert", "Rémi Lambert", ""],
  ["ISECOMAT", "10190", "NEUVILLE SUR VANNE", "0755643622", "Secteur 8", "secteur 8", "Secteur 8", ""],
  ["COULOUVRAT", "38110", "MONTAGNIEU", "0437066588", "Secteur 6", "rlambert", "Rémi Lambert", ""],
  ["REIMS MATERIAUX", "51100", "REIMS", "0310168341", "Secteur 8", "secteur 8", "Secteur 8", ""],
  ["MULTIMAT ETAIN", "55400", "ETAIN", "0376080123", "Secteur 8", "secteur 8", "Secteur 8", ""],
  ["CASTRES BOIS ET MATERIAUX", "81100", "CASTRES", "", "Secteur 4 + 4A", "bollagnon", "Bruno Ollagnon", ""],
  ["DUTREIX", "87000", "LIMOGES", "0555306758", "Secteur 9", "flo", "Secteur 9", ""],
  ["COTTIN", "74910", "SEYSSEL", "0450592048", "Secteur 7", "gsylvestre", "Secteur 7", ""],
  ["ART COLOR", "67590", "SCHWEIGHOUSE SUR MODER", "0388059867", "Secteur 8", "secteur 8", "Secteur 8", ""],
  ["BINA MATERIAUX", "57170", "CHÂTEAU SALINS", "0387866910", "Secteur 8", "secteur 8", "Secteur 8", ""],
  ["SILMATHS", "03630", "DESERTINES", "", "Secteur 6", "rlambert", "Rémi Lambert", "Secteur confirmé manuellement : 6."],
  ["FEMAT CHAMBERRY CBM", "73000", "CHAMBERY", "0482291435", "Secteur 6", "rlambert", "Rémi Lambert", ""],
];

const initialProspectionRecords = initialProspectionRows.map(([company, zip, city, phone, sector, userId, userName, reviewNote]) => ({
  id: `fm2023-${normalize(company).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
  company,
  zip,
  city,
  phone,
  sector,
  userId,
  userName,
  reviewNote,
  email: "",
  manager: "",
  source: "France Matériaux 2023",
  status: "to_call",
  priority: "normal",
  nextAction: "Voir le numéro",
  notes: "",
  completed: false,
  seed: true,
}));

const tutorialStepsConfig = [
  {
    id: "home",
    tab: "home",
    title: "Lire l'accueil",
    icon: "1",
    action: "Regarde le CA, l'objectif du mois et les comparaisons clés.",
    result: "Tu sais où voir ton avance ou ton retard.",
  },
  {
    id: "client360",
    tab: "client360",
    title: "Ouvrir une fiche client",
    icon: "2",
    action: "Tape un nom de client, clique sur le bon résultat, puis lis ses prix et statistiques.",
    result: "Tu sais retrouver les infos principales d'un client.",
  },
  {
    id: "order",
    tab: "order",
    title: "Préparer une commande",
    icon: "3",
    action: "Choisis un client, ajoute une référence, modifie la quantité, puis regarde le total.",
    result: "En formation, la commande est simulée.",
  },
  {
    id: "quote",
    tab: "quote",
    title: "Demander un devis",
    icon: "4",
    action: "Choisis un client, ajoute une référence à chiffrer et clique sur envoyer.",
    result: "Aucun e-mail réel n'est envoyé avec ce compte.",
  },
  {
    id: "sample",
    tab: "sample",
    title: "Demander un échantillon",
    icon: "5",
    action: "Choisis un client, ajoute la référence et le nombre d'échantillons.",
    result: "La demande est validée uniquement en simulation.",
  },
  {
    id: "notes",
    tab: "notes",
    title: "Faire une note de rendez-vous",
    icon: "6",
    action: "Choisis un client, écris une note ou teste le micro si la tablette le permet.",
    result: "Tu sais garder une trace d'une visite.",
  },
  {
    id: "promotion",
    tab: "promotion",
    title: "Montrer ou envoyer une promotion",
    icon: "7",
    action: "Ouvre une promotion en plein écran, puis teste l'envoi avec une adresse fictive.",
    result: "En formation, l'envoi reste simulé.",
  },
  {
    id: "tarif",
    tab: "tarif",
    title: "Envoyer un tarif ou un document",
    icon: "8",
    action: "Ouvre Tarifs & Documents, sélectionne un document, puis teste l'envoi.",
    result: "Le compte formation valide l'étape sans envoyer de vrai mail.",
  },
  {
    id: "prenet",
    tab: "prenet",
    title: "Consulter les prix nets",
    icon: "9",
    action: "Recherche un client, clique sur le bon résultat, puis regarde ses prix nets.",
    result: "Tu sais retrouver le tarif client en rendez-vous.",
  },
  {
    id: "tour",
    tab: "tour",
    title: "Préparer une tournée",
    icon: "10",
    action: "Recherche des clients, coche-les et observe l'itinéraire.",
    result: "Tu sais préparer une journée terrain.",
  },
  {
    id: "backlog",
    tab: "backlog",
    title: "Lire les reliquats et reprises",
    icon: "11",
    action: "Ouvre l'onglet, filtre par client ou référence, puis repère ce qui est à traiter.",
    result: "Tu sais voir ce qui attend chez un client.",
  },
  {
    id: "expenses",
    tab: "expenses",
    title: "Saisir une note de frais",
    icon: "12",
    action: "Ajoute un frais, une photo justificative si besoin, puis simule l'envoi.",
    result: "Aucune note réelle n'est envoyée.",
  },
];

const clientSearch = document.querySelector("#clientSearch");
const clientSuggestions = document.querySelector("#clientSuggestions");
const selectedClientBox = document.querySelector("#selectedClient");
const clientStatus = document.querySelector("#clientStatus");
const orderLines = document.querySelector("#orderLines");
const productRefs = document.querySelector("#productRefs");
const summaryClient = document.querySelector("#summaryClient");
const summaryLines = document.querySelector("#summaryLines");
const summaryTotal = document.querySelector("#summaryTotal");
const orderNote = document.querySelector("#orderNote");
const loginView = document.querySelector("#loginView");
const appView = document.querySelector("#appView");
const appHeader = document.querySelector(".app-header");
const headerActions = document.querySelector(".header-actions");
const loginForm = document.querySelector("#loginForm");
const loginId = document.querySelector("#loginId");
const loginPassword = document.querySelector("#loginPassword");
const toggleLoginPassword = document.querySelector("#toggleLoginPassword");
const rememberLogin = document.querySelector("#rememberLogin");
const loginError = document.querySelector("#loginError");
const loginSubmitButton = document.querySelector("#loginSubmitButton");
const loginProgress = document.querySelector("#loginProgress");
const loginProgressTitle = document.querySelector("#loginProgressTitle");
const loginProgressPercent = document.querySelector("#loginProgressPercent");
const loginProgressBar = document.querySelector("#loginProgressBar");
const loginProgressDetail = document.querySelector("#loginProgressDetail");
const loginProgressSteps = Array.from(document.querySelectorAll("[data-login-step]"));
const forgotPasswordButton = document.querySelector("#forgotPasswordButton");
const passwordResetCard = document.querySelector("#passwordResetCard");
const passwordResetRequestForm = document.querySelector("#passwordResetRequestForm");
const passwordResetConfirmForm = document.querySelector("#passwordResetConfirmForm");
const passwordResetEmail = document.querySelector("#passwordResetEmail");
const passwordResetCode = document.querySelector("#passwordResetCode");
const newPassword = document.querySelector("#newPassword");
const confirmNewPassword = document.querySelector("#confirmNewPassword");
const passwordResetStatus = document.querySelector("#passwordResetStatus");
const requestResetButton = document.querySelector("#requestResetButton");
const confirmResetButton = document.querySelector("#confirmResetButton");
const backToLoginButton = document.querySelector("#backToLoginButton");
const logoutButton = document.querySelector("#logoutButton");
const displayModeToggle = document.querySelector("#displayModeToggle");
const tabletMenuToggle = document.querySelector("#tabletMenuToggle");
const tabletMenuBackdrop = document.querySelector("#tabletMenuBackdrop");
const themeToggle = document.querySelector("#themeToggle");
const offlineStatus = document.querySelector("#offlineStatus");
const syncStatus = document.querySelector("#syncStatus");
const globalSearchInput = document.querySelector("#globalSearchInput");
const globalSearchResults = document.querySelector("#globalSearchResults");
const sessionLabel = document.querySelector("#sessionLabel");
const appTabs = document.querySelector(".app-tabs");
const tutorialTab = document.querySelector("#tutorialTab");
const homeTab = document.querySelector("#homeTab");
const client360Tab = document.querySelector("#client360Tab");
const statsTab = document.querySelector("#statsTab");
const antiErosionTab = document.querySelector("#antiErosionTab");
const orderTab = document.querySelector("#orderTab");
const historyTab = document.querySelector("#historyTab");
const quoteTab = document.querySelector("#quoteTab");
const sampleTab = document.querySelector("#sampleTab");
const expensesTab = document.querySelector("#expensesTab");
const notesTab = document.querySelector("#notesTab");
const notesReminderBadge = document.querySelector("#notesReminderBadge");
const tourTab = document.querySelector("#tourTab");
const relanceTab = document.querySelector("#relanceTab");
const guideTab = document.querySelector("#guideTab");
const guideView = document.querySelector("#guideView");
const relanceView = document.querySelector("#relanceView");
const backlogTab = document.querySelector("#backlogTab");
const prenetTab = document.querySelector("#prenetTab");
const tarifTab = document.querySelector("#tarifTab");
const promotionTab = document.querySelector("#promotionTab");
const problemTab = document.querySelector("#problemTab");
const adminTab = document.querySelector("#adminTab");
const adminCheckingTab = document.querySelector("#adminCheckingTab");
const adminExecutiveExpensesTab = document.querySelector("#adminExecutiveExpensesTab");
const adminPrenetTab = document.querySelector("#adminPrenetTab");
const adminPurchaseTab = document.querySelector("#adminPurchaseTab");
const adminDirectionTab = document.querySelector("#adminDirectionTab");
const adminCentralesTab = document.querySelector("#adminCentralesTab");
const centralesReminderBadge = document.querySelector("#centralesReminderBadge");
const adminOffrePrixTab = document.querySelector("#adminOffrePrixTab");
const adminOrderTab = document.querySelector("#adminOrderTab");
const tutorialView = document.querySelector("#tutorialView");
const homeView = document.querySelector("#homeView");
const client360View = document.querySelector("#client360View");
const statsView = document.querySelector("#statsView");
const antiErosionView = document.querySelector("#antiErosionView");
const orderView = document.querySelector("#orderView");
const quoteView = document.querySelector("#quoteView");
const sampleView = document.querySelector("#sampleView");
const expensesView = document.querySelector("#expensesView");
const historyView = document.querySelector("#historyView");
const historyDescription = document.querySelector("#historyDescription");
const historyRefresh = document.querySelector("#historyRefresh");
const historySearch = document.querySelector("#historySearch");
const historyCommercialField = document.querySelector("#historyCommercialField");
const historyCommercialFilter = document.querySelector("#historyCommercialFilter");
const historySort = document.querySelector("#historySort");
const historySummary = document.querySelector("#historySummary");
const deliveryHistoryList = document.querySelector("#deliveryHistoryList");
const notesView = document.querySelector("#notesView");
const tourView = document.querySelector("#tourView");
const backlogView = document.querySelector("#backlogView");
const prenetView = document.querySelector("#prenetView");
const tarifView = document.querySelector("#tarifView");
const promotionView = document.querySelector("#promotionView");
const problemView = document.querySelector("#problemView");
const adminView = document.querySelector("#adminView");
const adminCheckingView = document.querySelector("#adminCheckingView");
const adminExecutiveExpensesView = document.querySelector("#adminExecutiveExpensesView");
const adminPrenetView = document.querySelector("#adminPrenetView");
const adminPurchaseView = document.querySelector("#adminPurchaseView");
const adminDirectionView = document.querySelector("#adminDirectionView");
const adminCentralesView = document.querySelector("#adminCentralesView");
const adminOffrePrixView = document.querySelector("#adminOffrePrixView");
const offrePrixClientSearch = document.querySelector("#offrePrixClientSearch");
const offrePrixClientSuggestions = document.querySelector("#offrePrixClientSuggestions");
const offrePrixSelectedClient = document.querySelector("#offrePrixSelectedClient");
const offrePrixClientLookup = document.querySelector("#offrePrixClientLookup");
const offrePrixProspectForm = document.querySelector("#offrePrixProspectForm");
const offrePrixProspectCompany = document.querySelector("#offrePrixProspectCompany");
const offrePrixProspectContact = document.querySelector("#offrePrixProspectContact");
const offrePrixProspectPhone = document.querySelector("#offrePrixProspectPhone");
const offrePrixProspectEmail = document.querySelector("#offrePrixProspectEmail");
const offrePrixProspectAddress = document.querySelector("#offrePrixProspectAddress");
const offrePrixProspectZip = document.querySelector("#offrePrixProspectZip");
const offrePrixProspectCity = document.querySelector("#offrePrixProspectCity");
const offrePrixLines = document.querySelector("#offrePrixLines");
const offrePrixAddLine = document.querySelector("#offrePrixAddLine");
const offrePrixClearLines = document.querySelector("#offrePrixClearLines");
const offrePrixTotal = document.querySelector("#offrePrixTotal");
const offrePrixMarginTotal = document.querySelector("#offrePrixMarginTotal");
const offrePrixMarginTotalLabel = document.querySelector("#offrePrixMarginTotalLabel");
const offrePrixPreview = document.querySelector("#offrePrixPreview");
const offrePrixExportCsv = document.querySelector("#offrePrixExportCsv");
const offrePrixValidUntil = document.querySelector("#offrePrixValidUntil");
const offrePrixEmail = document.querySelector("#offrePrixEmail");
const offrePrixMessage = document.querySelector("#offrePrixMessage");
const offrePrixSend = document.querySelector("#offrePrixSend");
const offrePrixSaveDraft = document.querySelector("#offrePrixSaveDraft");
const offrePrixCancelEdit = document.querySelector("#offrePrixCancelEdit");
const offrePrixStatus = document.querySelector("#offrePrixStatus");
const offrePrixDropzone = document.querySelector("#offrePrixDropzone");
const offrePrixImportInput = document.querySelector("#offrePrixImportInput");
const offrePrixHistoryList = document.querySelector("#offrePrixHistoryList");
const offrePrixHistorySearch = document.querySelector("#offrePrixHistorySearch");
const offrePrixHistorySectorFilter = document.querySelector("#offrePrixHistorySectorFilter");
const offrePrixHistoryExport = document.querySelector("#offrePrixHistoryExport");
const adminOrderView = document.querySelector("#adminOrderView");
const adminOrderClientSearch = document.querySelector("#adminOrderClientSearch");
const adminOrderClientSuggestions = document.querySelector("#adminOrderClientSuggestions");
const adminOrderSelectedClientBox = document.querySelector("#adminOrderSelectedClient");
const adminOrderClientStatus = document.querySelector("#adminOrderClientStatus");
const adminOrderLinesBody = document.querySelector("#adminOrderLines");
const adminOrderAddLine = document.querySelector("#adminOrderAddLine");
const adminOrderSummaryClient = document.querySelector("#adminOrderSummaryClient");
const adminOrderSummaryLines = document.querySelector("#adminOrderSummaryLines");
const adminOrderSummaryTotal = document.querySelector("#adminOrderSummaryTotal");
const adminOrderNote = document.querySelector("#adminOrderNote");
const adminOrderSend = document.querySelector("#adminOrderSend");
const previewAdminOrderFilesButton = document.querySelector("#previewAdminOrderFiles");
const previewOrderFilesButton = document.querySelector("#previewOrderFiles");
const saveOrderDraftButton = document.querySelector("#saveOrderDraft");
const saveAdminOrderDraftButton = document.querySelector("#saveAdminOrderDraft");
const adminOrderHistoryCount = document.querySelector("#adminOrderHistoryCount");
const adminOrderClearHistory = document.querySelector("#adminOrderClearHistory");
const adminOrderHistoryList = document.querySelector("#adminOrderHistoryList");
const adminOrderHistoryDetail = document.querySelector("#adminOrderHistoryDetail");
const centralesRelanceCount = document.querySelector("#centralesRelanceCount");
const centralesSearch = document.querySelector("#centralesSearch");
const centralesAddButton = document.querySelector("#centralesAddButton");
const centralesNewForm = document.querySelector("#centralesNewForm");
const centralesNewCompany = document.querySelector("#centralesNewCompany");
const centralesNewContactName = document.querySelector("#centralesNewContactName");
const centralesNewContactPhone = document.querySelector("#centralesNewContactPhone");
const centralesNewContactEmail = document.querySelector("#centralesNewContactEmail");
const centralesNewSubmit = document.querySelector("#centralesNewSubmit");
const centralesNewCancel = document.querySelector("#centralesNewCancel");
const centralesStatus = document.querySelector("#centralesStatus");
const centralesList = document.querySelector("#centralesList");
const centralesDetail = document.querySelector("#centralesDetail");
const centralesFilters = document.querySelector("#centralesFilters");
const refreshAdminLogs = document.querySelector("#refreshAdminLogs");
const adminLogStatus = document.querySelector("#adminLogStatus");
const adminSendHistoryBody = document.querySelector("#adminSendHistoryBody");
const adminSendHistoryTotal = document.querySelector("#adminSendHistoryTotal");
const adminSendHistoryFilters = document.querySelector("#adminSendHistoryFilters");
const adminActivityCount = document.querySelector("#adminActivityCount");
const adminOrderCount = document.querySelector("#adminOrderCount");
const adminDocumentCount = document.querySelector("#adminDocumentCount");
const adminClientCount = document.querySelector("#adminClientCount");
const adminNoteCount = document.querySelector("#adminNoteCount");
const adminReminderCount = document.querySelector("#adminReminderCount");
const adminExpenseCount = document.querySelector("#adminExpenseCount");
const adminSampleCount = document.querySelector("#adminSampleCount");
const adminExpenseTotal = document.querySelector("#adminExpenseTotal");
const adminExpenseBody = document.querySelector("#adminExpenseBody");
const adminSampleTotal = document.querySelector("#adminSampleTotal");
const adminSampleBody = document.querySelector("#adminSampleBody");
const adminSampleAnalyze = document.querySelector("#adminSampleAnalyze");
const adminSampleExport = document.querySelector("#adminSampleExport");
const adminSampleAnalysis = document.querySelector("#adminSampleAnalysis");
const adminScopeFilter = document.querySelector("#adminScopeFilter");
const adminActivityFeed = document.querySelector("#adminActivityFeed");
const resetAdminDashboard = document.querySelector("#resetAdminDashboard");
const refreshAdminChecking = document.querySelector("#refreshAdminChecking");
const adminCheckingBody = document.querySelector("#adminCheckingBody");
const adminCheckingTotal = document.querySelector("#adminCheckingTotal");
const checkingStatus = document.querySelector("#checkingStatus");
const checkingOkCount = document.querySelector("#checkingOkCount");
const checkingWarnCount = document.querySelector("#checkingWarnCount");
const checkingRevenueTotal = document.querySelector("#checkingRevenueTotal");
const checkingObjectiveRate = document.querySelector("#checkingObjectiveRate");
const checkingObjectiveTrend = document.querySelector("#checkingObjectiveTrend");
const checkingObjectiveProgress = document.querySelector("#checkingObjectiveProgress");
const checkingObjectiveProgressBar = document.querySelector("#checkingObjectiveProgressBar");
const checkingObjectiveDetail = document.querySelector("#checkingObjectiveDetail");
const checkingTeamGoalCount = document.querySelector("#checkingTeamGoalCount");
const checkingTeamGoalBadge = document.querySelector("#checkingTeamGoalBadge");
const checkingTeamGoalProgress = document.querySelector("#checkingTeamGoalProgress");
const checkingTeamGoalProgressBar = document.querySelector("#checkingTeamGoalProgressBar");
const checkingTeamGoalDetail = document.querySelector("#checkingTeamGoalDetail");
const checkingSource = document.querySelector("#checkingSource");
const checkingUpdatedAt = document.querySelector("#checkingUpdatedAt");
const statsClientFilter = document.querySelector("#statsClientFilter");
const statsClientSuggestions = document.querySelector("#statsClientSuggestions");
const statsClientChips = document.querySelector("#statsClientChips");
const statsReferenceFilter = document.querySelector("#statsReferenceFilter");
const statsArticleFilter = document.querySelector("#statsArticleFilter");
const statsFamilyFilter = document.querySelector("#statsFamilyFilter");
const statsSortSelect = document.querySelector("#statsSortSelect");
const statsResetFilters = document.querySelector("#statsResetFilters");
const statsReportRecipient = document.querySelector("#statsReportRecipient");
const sendStatsReport = document.querySelector("#sendStatsReport");
const statsReportStatus = document.querySelector("#statsReportStatus");
const previewStatsReport = document.querySelector("#previewStatsReport");
const toggleStatsSendPanel = document.querySelector("#toggleStatsSendPanel");
const exportStatsCsv = document.querySelector("#exportStatsCsv");
const statsSendPanel = document.querySelector("#statsSendPanel");
const statsSourceBadge = document.querySelector("#statsSourceBadge");
const statsTotalCa = document.querySelector("#statsTotalCa");
const statsTotalPreviousCa = document.querySelector("#statsTotalPreviousCa");
const statsTotalGapCa = document.querySelector("#statsTotalGapCa");
const statsTotalRows = document.querySelector("#statsTotalRows");
const statsTotalGapQty = document.querySelector("#statsTotalGapQty");
const statsArticleBody = document.querySelector("#statsArticleBody");
const adminPrenetCommercialFilter = document.querySelector("#adminPrenetCommercialFilter");
const adminPrenetSearch = document.querySelector("#adminPrenetSearch");
const adminPrenetSuggestions = document.querySelector("#adminPrenetSuggestions");
const adminPrenetSelected = document.querySelector("#adminPrenetSelected");
const adminPrenetSelectedName = document.querySelector("#adminPrenetSelectedName");
const adminPrenetSelectedMeta = document.querySelector("#adminPrenetSelectedMeta");
const adminPrenetClearClient = document.querySelector("#adminPrenetClearClient");
const adminPrenetReferenceInput = document.querySelector("#adminPrenetReferenceInput");
const adminPrenetReferenceSuggestions = document.querySelector("#adminPrenetReferenceSuggestions");
const adminPrenetReferenceChips = document.querySelector("#adminPrenetReferenceChips");
const adminPrenetDownload = document.querySelector("#adminPrenetDownload");
const adminPrenetEmail = document.querySelector("#adminPrenetEmail");
const adminPrenetSend = document.querySelector("#adminPrenetSend");
const adminPrenetSendStatus = document.querySelector("#adminPrenetSendStatus");
const adminPrenetBody = document.querySelector("#adminPrenetBody");
const adminPrenetCount = document.querySelector("#adminPrenetCount");
const adminPrenetRefresh = document.querySelector("#adminPrenetRefresh");
const adminPurchaseCount = document.querySelector("#adminPurchaseCount");
const adminPurchaseCountHausse = document.querySelector("#adminPurchaseCountHausse");
const adminPurchaseCountBaisse = document.querySelector("#adminPurchaseCountBaisse");
const adminPurchaseCountStable = document.querySelector("#adminPurchaseCountStable");
const adminPurchaseCountNouveau = document.querySelector("#adminPurchaseCountNouveau");
const adminPurchaseCountRupture = document.querySelector("#adminPurchaseCountRupture");
const adminPurchaseCountMargeFaible = document.querySelector("#adminPurchaseCountMargeFaible");
const adminPurchaseDropzone = document.querySelector("#adminPurchaseDropzone");
const adminPurchaseFileInput = document.querySelector("#adminPurchaseFileInput");
const adminPurchaseLastImport = document.querySelector("#adminPurchaseLastImport");
const adminPurchaseSearch = document.querySelector("#adminPurchaseSearch");
const adminPurchaseStatusSelect = document.querySelector("#adminPurchaseStatusSelect");
const adminPurchaseSummary = document.querySelector("#adminPurchaseSummary");
const adminPurchaseStatus = document.querySelector("#adminPurchaseStatus");
const adminPurchaseBody = document.querySelector("#adminPurchaseBody");
const adminPurchaseExport = document.querySelector("#adminPurchaseExport");
const directionRefreshBtn = document.querySelector("#directionRefreshBtn");
const directionStatus = document.querySelector("#directionStatus");
const directionTotalCa = document.querySelector("#directionTotalCa");
const directionTotalRows = document.querySelector("#directionTotalRows");
const directionTotalCaPrev = document.querySelector("#directionTotalCaPrev");
const directionGapCa = document.querySelector("#directionGapCa");
const directionGapCaPct = document.querySelector("#directionGapCaPct");
const directionMarginTotal = document.querySelector("#directionMarginTotal");
const directionMarginCoverage = document.querySelector("#directionMarginCoverage");
const directionMarginPct = document.querySelector("#directionMarginPct");
const directionClassACount = document.querySelector("#directionClassACount");
const directionClassADetail = document.querySelector("#directionClassADetail");
const directionAbcTable = document.querySelector("#directionAbcTable");
const directionAbcBody = document.querySelector("#directionAbcBody");
const directionClientsUpBody = document.querySelector("#directionClientsUpBody");
const directionClientsDownBody = document.querySelector("#directionClientsDownBody");
const directionFamiliesUpBody = document.querySelector("#directionFamiliesUpBody");
const directionFamiliesDownBody = document.querySelector("#directionFamiliesDownBody");
const adminRuptureTab = document.querySelector("#adminRuptureTab");
const adminRuptureView = document.querySelector("#adminRuptureView");
const adminRuptureCount = document.querySelector("#adminRuptureCount");
const adminRuptureCountTotal = document.querySelector("#adminRuptureCountTotal");
const adminRuptureCountNouveau = document.querySelector("#adminRuptureCountNouveau");
const adminRuptureCountRepousse = document.querySelector("#adminRuptureCountRepousse");
const adminRuptureCountAmeliore = document.querySelector("#adminRuptureCountAmeliore");
const adminRuptureCountSansDate = document.querySelector("#adminRuptureCountSansDate");
const adminRuptureCountRetour = document.querySelector("#adminRuptureCountRetour");
const adminRuptureDropzone = document.querySelector("#adminRuptureDropzone");
const adminRuptureFileInput = document.querySelector("#adminRuptureFileInput");
const adminRuptureLastImport = document.querySelector("#adminRuptureLastImport");
const adminRuptureSearch = document.querySelector("#adminRuptureSearch");
const adminRuptureStatusSelect = document.querySelector("#adminRuptureStatusSelect");
const adminRuptureSummary = document.querySelector("#adminRuptureSummary");
const adminRuptureStatus = document.querySelector("#adminRuptureStatus");
const adminRuptureBody = document.querySelector("#adminRuptureBody");
const adminRuptureRetourBox = document.querySelector("#adminRuptureRetourBox");
const adminStockTab = document.querySelector("#adminStockTab");
const adminStockView = document.querySelector("#adminStockView");
const adminStockCount = document.querySelector("#adminStockCount");
const adminStockCountTotal = document.querySelector("#adminStockCountTotal");
const adminStockCountNouveau = document.querySelector("#adminStockCountNouveau");
const adminStockCountHausse = document.querySelector("#adminStockCountHausse");
const adminStockCountBaisse = document.querySelector("#adminStockCountBaisse");
const adminStockCountStable = document.querySelector("#adminStockCountStable");
const adminStockCountDisparu = document.querySelector("#adminStockCountDisparu");
const adminStockDropzone = document.querySelector("#adminStockDropzone");
const adminStockFileInput = document.querySelector("#adminStockFileInput");
const adminStockLastImport = document.querySelector("#adminStockLastImport");
const adminStockSearch = document.querySelector("#adminStockSearch");
const adminStockStatusSelect = document.querySelector("#adminStockStatusSelect");
const adminStockQtyMin = document.querySelector("#adminStockQtyMin");
const adminStockQtyMax = document.querySelector("#adminStockQtyMax");
const adminStockSummary = document.querySelector("#adminStockSummary");
const adminStockStatus = document.querySelector("#adminStockStatus");
const adminStockBody = document.querySelector("#adminStockBody");
const adminStockDisparusBox = document.querySelector("#adminStockDisparusBox");
const stockAlertSearch = document.querySelector("#stockAlertSearch");
const stockAlertSuggestions = document.querySelector("#stockAlertSuggestions");
const stockAlertMinQty = document.querySelector("#stockAlertMinQty");
const stockAlertAdd = document.querySelector("#stockAlertAdd");
const stockAlertStatus = document.querySelector("#stockAlertStatus");
const stockAlertsList = document.querySelector("#stockAlertsList");
const adminNotificationsCount = document.querySelector("#adminNotificationsCount");
const adminNotificationsList = document.querySelector("#adminNotificationsList");
let adminCentralesLoadedForNotifications = false;
const prospectionReminderModal = document.querySelector("#prospectionReminderModal");
const prospectionReminderOk = document.querySelector("#prospectionReminderOk");
const tutorialSteps = document.querySelector("#tutorialSteps");
const tutorialProgressBar = document.querySelector("#tutorialProgressBar");
const tutorialProgressText = document.querySelector("#tutorialProgressText");
const resetTutorialProgress = document.querySelector("#resetTutorialProgress");
const historyList = document.querySelector("#historyList");
const historyDetail = document.querySelector("#historyDetail");
const historyCount = document.querySelector("#historyCount");
const clearHistoryOrders = document.querySelector("#clearHistoryOrders");
const quoteClientSearch = document.querySelector("#quoteClientSearch");
const quoteClientSuggestions = document.querySelector("#quoteClientSuggestions");
const quoteSelectedClient = document.querySelector("#quoteSelectedClient");
const quoteStatus = document.querySelector("#quoteStatus");
const quoteClientLookup = document.querySelector("#quoteClientLookup");
const quoteProspectForm = document.querySelector("#quoteProspectForm");
const quoteProspectCompany = document.querySelector("#quoteProspectCompany");
const quoteProspectContact = document.querySelector("#quoteProspectContact");
const quoteProspectPhone = document.querySelector("#quoteProspectPhone");
const quoteProspectEmail = document.querySelector("#quoteProspectEmail");
const quoteProspectAddress = document.querySelector("#quoteProspectAddress");
const quoteProspectZip = document.querySelector("#quoteProspectZip");
const quoteProspectCity = document.querySelector("#quoteProspectCity");
const quoteLines = document.querySelector("#quoteLines");
const quoteNote = document.querySelector("#quoteNote");
const addQuoteLine = document.querySelector("#addQuoteLine");
const sendQuoteRequest = document.querySelector("#sendQuoteRequest");
const quoteSendStatus = document.querySelector("#quoteSendStatus");
const quoteHistorySearch = document.querySelector("#quoteHistorySearch");
const quoteHistoryList = document.querySelector("#quoteHistoryList");
const sampleClientSearch = document.querySelector("#sampleClientSearch");
const sampleClientSuggestions = document.querySelector("#sampleClientSuggestions");
const sampleSelectedClient = document.querySelector("#sampleSelectedClient");
const sampleStatus = document.querySelector("#sampleStatus");
const sampleLines = document.querySelector("#sampleLines");
const sampleNote = document.querySelector("#sampleNote");
const addSampleLine = document.querySelector("#addSampleLine");
const sendSampleRequest = document.querySelector("#sendSampleRequest");
const sampleSendStatus = document.querySelector("#sampleSendStatus");
const sampleHistorySearch = document.querySelector("#sampleHistorySearch");
const sampleHistoryList = document.querySelector("#sampleHistoryList");
const expensesPeriod = document.querySelector("#expensesPeriod");
const expensesNote = document.querySelector("#expensesNote");
const expensesLines = document.querySelector("#expensesLines");
const addExpenseLine = document.querySelector("#addExpenseLine");
const newExpenseDraft = document.querySelector("#newExpenseDraft");
const saveExpenseDraft = document.querySelector("#saveExpenseDraft");
const sendExpenseReport = document.querySelector("#sendExpenseReport");
const expensesSendStatus = document.querySelector("#expensesSendStatus");
const expensesStatus = document.querySelector("#expensesStatus");
const expensesTotalAmount = document.querySelector("#expensesTotalAmount");
const expensesTotalVat = document.querySelector("#expensesTotalVat");
const expensesTotalRefund = document.querySelector("#expensesTotalRefund");
const expenseHistorySearch = document.querySelector("#expenseHistorySearch");
const expenseHistoryList = document.querySelector("#expenseHistoryList");
const executiveExpenseOwner = document.querySelector("#executiveExpenseOwner");
const executiveExpensesPeriod = document.querySelector("#executiveExpensesPeriod");
const executiveExpensesNote = document.querySelector("#executiveExpensesNote");
const executiveExpensesLines = document.querySelector("#executiveExpensesLines");
const addExecutiveExpenseLine = document.querySelector("#addExecutiveExpenseLine");
const resetExecutiveExpenses = document.querySelector("#resetExecutiveExpenses");
const saveExecutiveExpenseDraft = document.querySelector("#saveExecutiveExpenseDraft");
const sendExecutiveExpenseReport = document.querySelector("#sendExecutiveExpenseReport");
const executiveExpensesSendStatus = document.querySelector("#executiveExpensesSendStatus");
const executiveExpensesStatus = document.querySelector("#executiveExpensesStatus");
const executiveExpensesTotalAmount = document.querySelector("#executiveExpensesTotalAmount");
const executiveExpensesTotalVat = document.querySelector("#executiveExpensesTotalVat");
const executiveExpenseHistorySearch = document.querySelector("#executiveExpenseHistorySearch");
const executiveExpenseHistoryList = document.querySelector("#executiveExpenseHistoryList");
const notesClientSearch = document.querySelector("#notesClientSearch");
const notesClientSuggestions = document.querySelector("#notesClientSuggestions");
const showAllNotesButton = document.querySelector("#showAllNotesButton");
const notesReminderFocus = document.querySelector("#notesReminderFocus");
const notesStatus = document.querySelector("#notesStatus");
const notesSelectedClient = document.querySelector("#notesSelectedClient");
const notesForm = document.querySelector("#notesForm");
const notesDate = document.querySelector("#notesDate");
const notesText = document.querySelector("#notesText");
const startVoiceNote = document.querySelector("#startVoiceNote");
const voiceNoteStatus = document.querySelector("#voiceNoteStatus");
const saveNoteButton = document.querySelector("#saveNoteButton");
const finishVisitButton = document.querySelector("#finishVisitButton");
const exportVisitReportButton = document.querySelector("#exportVisitReportButton");
const cancelEditNote = document.querySelector("#cancelEditNote");
const notesCount = document.querySelector("#notesCount");
const notesList = document.querySelector("#notesList");
const notesHistoryTitle = document.querySelector("#notesHistoryTitle");
const reportStartDate = document.querySelector("#reportStartDate");
const reportEndDate = document.querySelector("#reportEndDate");
const exportPeriodReportButton = document.querySelector("#exportPeriodReportButton");
const sendVisitReportButton = document.querySelector("#sendVisitReportButton");
const tourSearch = document.querySelector("#tourSearch");
const tourMap = document.querySelector("#tourMap");
const tourClientList = document.querySelector("#tourClientList");
const tourSelectedList = document.querySelector("#tourSelectedList");
const tourSelectionCount = document.querySelector("#tourSelectionCount");
const tourResultCount = document.querySelector("#tourResultCount");
const tourMapTitle = document.querySelector("#tourMapTitle");
const tourRouteSummary = document.querySelector("#tourRouteSummary");
const locateTourUser = document.querySelector("#locateTourUser");
const tourLocationStatus = document.querySelector("#tourLocationStatus");
const openGoogleMapsRoute = document.querySelector("#openGoogleMapsRoute");
const openWazeRoute = document.querySelector("#openWazeRoute");
const clearTourSelection = document.querySelector("#clearTourSelection");
const tourName = document.querySelector("#tourName");
const savedTourSelect = document.querySelector("#savedTourSelect");
const saveTourButton = document.querySelector("#saveTourButton");
const loadTourButton = document.querySelector("#loadTourButton");
const deleteTourButton = document.querySelector("#deleteTourButton");
const backlogStatus = document.querySelector("#backlogStatus");
const backlogRemainderCount = document.querySelector("#backlogRemainderCount");
const backlogReturnCount = document.querySelector("#backlogReturnCount");
const backlogTotalCount = document.querySelector("#backlogTotalCount");
const backlogSearch = document.querySelector("#backlogSearch");
const backlogTypeFilter = document.querySelector("#backlogTypeFilter");
const backlogSectorField = document.querySelector("#backlogSectorField");
const backlogSectorFilter = document.querySelector("#backlogSectorFilter");
const backlogTypeField = document.querySelector("#backlogTypeField");
const backlogTypeSelect = document.querySelector("#backlogTypeSelect");
const backlogHelper = document.querySelector("#backlogHelper");
const backlogRemainderScope = document.querySelector("#backlogRemainderScope");
const backlogHideResolved = document.querySelector("#backlogHideResolved");
const backlogHideResolvedKey = "schullerBacklogHideResolved";

function isBacklogHidingResolved() {
  try {
    return localStorage.getItem(backlogHideResolvedKey) === "1";
  } catch (error) {
    return false;
  }
}

function syncBacklogHideResolvedButton() {
  if (!backlogHideResolved) return;
  const hiding = isBacklogHidingResolved();
  backlogHideResolved.classList.toggle("is-active", hiding);
  backlogHideResolved.setAttribute("aria-pressed", hiding ? "true" : "false");
  backlogHideResolved.textContent = hiding ? "Afficher les litiges résolus" : "Masquer les litiges résolus";
}
const refreshBacklog = document.querySelector("#refreshBacklog");
const backlogBody = document.querySelector("#backlogBody");
const refreshDashboardData = document.querySelector("#refreshDashboardData");
const prenetClientSearch = document.querySelector("#prenetClientSearch");
const prenetClientSuggestions = document.querySelector("#prenetClientSuggestions");
const prenetResult = document.querySelector("#prenetResult");
const prenetSector = document.querySelector("#prenetSector");
const prenetSendForm = document.querySelector("#prenetSendForm");
const prenetRecipient = document.querySelector("#prenetRecipient");
const prenetSendStatus = document.querySelector("#prenetSendStatus");
const sendPrenetPrices = document.querySelector("#sendPrenetPrices");
const previewPrenetPrices = document.querySelector("#previewPrenetPrices");
const selectTarif5010 = document.querySelector("#selectTarif5010");
const selectTarifBase = document.querySelector("#selectTarifBase");
const selectCatalogue2026 = document.querySelector("#selectCatalogue2026");
const selectAccountOpening = document.querySelector("#selectAccountOpening");
const previewTarif5010 = document.querySelector("#previewTarif5010");
const previewCatalogue2026 = document.querySelector("#previewCatalogue2026");
const prospectionTab = document.querySelector("#prospectionTab");
const prospectionView = document.querySelector("#prospectionView");
const prospectionProgressValue = document.querySelector("#prospectionProgressValue");
const prospectionProgressBar = document.querySelector("#prospectionProgressBar");
const prospectionWeekLabel = document.querySelector("#prospectionWeekLabel");
const prospectionCommercialFilterWrap = document.querySelector("#prospectionCommercialFilterWrap");
const prospectionCommercialFilter = document.querySelector("#prospectionCommercialFilter");
const prospectionSectorSelectWrap = document.querySelector("#prospectionSectorSelectWrap");
const prospectionSectorSelect = document.querySelector("#prospectionSectorSelect");
const prospectionStatusFilter = document.querySelector("#prospectionStatusFilter");
const prospectionCompany = document.querySelector("#prospectionCompany");
const prospectionCity = document.querySelector("#prospectionCity");
const prospectionAddButton = document.querySelector("#prospectionAddButton");
const prospectionExportButton = document.querySelector("#prospectionExportButton");
const prospectionImportWrap = document.querySelector("#prospectionImportWrap");
const prospectionImportFile = document.querySelector("#prospectionImportFile");
const prospectionStatus = document.querySelector("#prospectionStatus");
const prospectionAdminSummary = document.querySelector("#prospectionAdminSummary");
const prospectionList = document.querySelector("#prospectionList");
let centralesRecords = [];
let centralesBusy = false;
let selectedCentraleId = "";
let centralesFilter = "all";
let centraleDraftType = "appel";
let centraleContactFormOpen = false;
let prospectionRecords = [];
let prospectionUsers = [];
let prospectionWeekKey = "";
const promotionGrid = document.querySelector("#promotionGrid");
const promotionClientSearch = document.querySelector("#promotionClientSearch");
const promotionClientSuggestions = document.querySelector("#promotionClientSuggestions");
const promotionHistory = document.querySelector("#promotionHistory");
const promotionRecipient = document.querySelector("#promotionRecipient");
const promotionSendStatus = document.querySelector("#promotionSendStatus");
const sendSelectedPromotions = document.querySelector("#sendSelectedPromotions");
const refreshPromotionsButtons = Array.from(document.querySelectorAll(".refresh-promotions-button"));
const promotionModal = document.querySelector("#promotionModal");
const promotionModalTitle = document.querySelector("#promotionModalTitle");
const promotionPreviewFrame = document.querySelector("#promotionPreviewFrame");
const closePromotionModal = document.querySelector("#closePromotionModal");
const openPromotionExternal = document.querySelector("#openPromotionExternal");
const tarifClientSearch = document.querySelector("#tarifClientSearch");
const tarifClientSuggestions = document.querySelector("#tarifClientSuggestions");
const tarifSendForm = document.querySelector("#tarifSendForm");
const tarifRecipient = document.querySelector("#tarifRecipient");
const tarifSendStatus = document.querySelector("#tarifSendStatus");
const sendTarifButton = document.querySelector("#sendTarifButton");
const selectedTarifName = document.querySelector("#selectedTarifName");
const problemForm = document.querySelector("#problemForm");
const problemTabSelect = document.querySelector("#problemTabSelect");
const problemMessage = document.querySelector("#problemMessage");
const sendProblemReport = document.querySelector("#sendProblemReport");
const problemStatus = document.querySelector("#problemStatus");
const dashboardSectorSwitch = document.querySelector("#dashboardSectorSwitch");
const homeRemindersPanel = document.querySelector("#homeRemindersPanel");
const homeRemindersCount = document.querySelector("#homeRemindersCount");
const homeRemindersList = document.querySelector("#homeRemindersList");
const client360Search = document.querySelector("#client360Search");
const client360Suggestions = document.querySelector("#client360Suggestions");
const client360Status = document.querySelector("#client360Status");
const client360Summary = document.querySelector("#client360Summary");
const client360NotesCount = document.querySelector("#client360NotesCount");
const client360QuotesCount = document.querySelector("#client360QuotesCount");
const client360PrenetCount = document.querySelector("#client360PrenetCount");
const client360OrdersCount = document.querySelector("#client360OrdersCount");
const client360Notes = document.querySelector("#client360Notes");
const client360Quotes = document.querySelector("#client360Quotes");
const client360Prenets = document.querySelector("#client360Prenets");
const client360Orders = document.querySelector("#client360Orders");
const noteReminderEnabled = document.querySelector("#noteReminderEnabled");
const noteReminderFields = document.querySelector("#noteReminderFields");
const noteReminderDate = document.querySelector("#noteReminderDate");
const noteReminderText = document.querySelector("#noteReminderText");
const visitNextAction = document.querySelector("#visitNextAction");
const visitFollowupDays = document.querySelector("#visitFollowupDays");
const visitFollowupDaysLabel = document.querySelector("#visitFollowupDaysLabel");

function setPromotionsRefreshButtonsDisabled(disabled) {
  refreshPromotionsButtons.forEach((button) => {
    button.disabled = disabled;
  });
}

function setSyncStatus(state, message) {
  if (!syncStatus) return;
  syncStatus.className = `sync-status is-${state}`;
  syncStatus.textContent = message;
}

let adminLogsCache = [];
let adminExpenseReportsCache = [];
let adminSendHistoryCategoryFilter = "all";

const SEND_HISTORY_CATEGORY_BY_TYPE = {
  "Document envoyé": "tarifs",
  "Promotion envoyée": "promotions",
  "Prix nets envoyés": "prenets",
  "Analyse client envoyée": "statistiques",
};
const SEND_HISTORY_CATEGORY_LABELS = {
  tarifs: "Tarifs et documents",
  promotions: "Promotions",
  prenets: "Prix nets",
  statistiques: "Statistiques",
};

// Rend rapidement la main lorsque Google Apps Script ne répond pas. Les lectures
// lourdes ont leur propre plafond et l'interface garde la dernière donnée valide.
const POST_SERVICE_TIMEOUT_MS = 12000;
const POST_SERVICE_TIMEOUT_BY_ACTION = {
  login: 25000,
  session: 20000,
  logout: 2500,
  getAppData: 60000,
  // Lectures relayees par Firebase (reponse immediate si deja en memoire,
  // sinon Firebase attend Apps Script jusqu'a 50 s).
  getClientArticleStats: 60000,
  getDashboardStats: 125000,
  getDeliveryOrderHistory: 60000,
  getPurchaseComparatif: 60000, getPurchasePriceHistory: 120000, getRuptureComparatif: 60000, getRuptureHistory: 60000,
  getStockComparatif: 60000, getStockHistory: 60000, getStockAlertThresholds: 60000,
  getAntiErosionRequests: 60000, getPriceOffers: 60000, getMyExpenseDrafts: 60000,
  getExpenseReports: 60000, getPromotions: 60000, getReliquatsReprises: 60000,
  buildOffrePrixPdf: 90000,
  buildAdminPrenetPricesPdf: 90000,
  // Envois d'e-mails avec PDF : Apps Script met souvent 15 a 40 s. L'ancien
  // plafond de 12 s affichait "Delai depasse" alors que l'envoi continuait.
  sendTariff: 120000, sendDocuments: 120000, sendAdminPrenetPrices: 120000,
  sendClientStatsReport: 120000, sendQuoteRequest: 120000, sendSampleRequest: 120000,
  sendVisitReport: 120000, sendProblemReport: 120000, exportPriceOffers: 120000,
  // Imports et envois relayes par Firebase (jusqu'a 170 s cote serveur).
  sendOffrePrix: 180000, saveOffrePrixDraft: 90000, sendExpenseReport: 180000, sendExecutiveExpenseReport: 180000,
  importPurchasePriceExport: 180000, importRuptureExport: 180000, importStockExport: 180000,
};
// Actions sans effet de bord (lecture seule) : on peut les retenter automatiquement
// une fois en cas de coupure reseau ou de reponse invalide, sans risque de doublon.
const POST_SERVICE_RETRYABLE_ACTIONS = new Set([
  "getDeliveryOrderHistory", "getAntiErosionRequests",
  "getClientArticleStats",
  "getDashboardStats", "getPromotions", "getReliquatsReprises", "getProspectionData",
  "getPriceOffers", "getMyExpenseDrafts",
  "getPurchaseComparatif", "getPurchasePriceHistory", "getRuptureComparatif", "getStockComparatif",
  "getRuptureHistory", "getStockHistory",
  "buildOffrePrixPdf", "buildAdminPrenetPricesPdf",
  "login", "session",
]);

// Migration Firebase (voir MIGRATION_FIREBASE.md) : ces actions sont deja
// migrees et verifiees, elles passent desormais par le nouveau backend
// Firebase au lieu d'Apps Script. Tout le reste continue de passer par
// tariffConfig.endpoint (Apps Script) tant que la migration n'est pas
// terminee. Le jeton de session est le meme des deux cotes (Firebase delegue
// l'authentification a Apps Script), donc aucune action n'est cassee par ce
// changement.
const FIREBASE_API_ENDPOINT = "https://europe-west1-schuller-crm.cloudfunctions.net/api";
const FIREBASE_ACTIONS = new Set([
  "login", "logout", "session", "logActivity", "getAdminLogs", "getAppData",
  "confirmReset", "getProspectionData", "saveProspection", "deleteProspection", "getProspectionReminderSeen", "markProspectionReminderSeen",
  "getCentralesData", "saveCentraleRecord", "addCentraleEntry", "deleteCentraleEntry", "deleteCentraleRecord", "addCentraleContact",
  "deleteCentraleContact", "getOrders", "saveOrder", "deleteOrder", "getPurchaseComparatif", "getRuptureComparatif",
  "getRuptureHistory", "getStockComparatif", "getStockHistory", "getStockAlertThresholds", "getAntiErosionRequests", "getPriceOffers",
  "getMyExpenseDrafts", "getExpenseReports", "getDashboardStats", "getClientArticleStats", "getPromotions", "getReliquatsReprises",
  "getDeliveryOrderHistory", "savePurchaseCatalogPrice", "saveStockAlertThresholds",
  "createAntiErosionRequest", "updateAntiErosionRequest", "saveOffrePrixDraft", "deletePriceOffer", "sendOffrePrix", "saveExpenseDraftSummary",
  "deleteExpenseReport", "sendExpenseReport", "sendExecutiveExpenseReport",
  "getExecutiveExpenses", "saveExecutiveExpense", "deleteExecutiveExpense",
  "getClientNotes", "saveClientNotes", "getSavedTours", "saveSavedTour",
]);

// Imports lourds (achat, rupture, stock) : envoyes directement a Apps Script comme avant
// la migration (05/10/2026). Via Firebase, Google renvoyait une reponse vide ou trop tardive.
// Apres un import, les lectures suivantes demandent a Firebase de relire (refresh=1).
const importRefreshPending = { purchase: false, rupture: false, stock: false };
function refreshParam(group) {
  return importRefreshPending[group] ? { refresh: "1" } : {};
}

function endpointForAction(action) {
  return FIREBASE_ACTIONS.has(action) ? FIREBASE_API_ENDPOINT : tariffConfig.endpoint;
}

const postServiceInFlightReads = new Map();
let latestVisibleSyncRequest = 0;

function postService(parameters) {
  const action = String(parameters?.action || "");
  const isReadOnlyAction = action === "login" || action === "session" || action.startsWith("get");
  if (!isReadOnlyAction) return executePostService(parameters);
  const dedupePayload = { ...parameters };
  delete dedupePayload.timeoutMs;
  delete dedupePayload.background;
  const dedupeKey = new URLSearchParams(dedupePayload).toString();
  if (postServiceInFlightReads.has(dedupeKey)) {
    const existing = postServiceInFlightReads.get(dedupeKey);
    if (parameters.background) return existing;
    const visibleSyncRequest = ++latestVisibleSyncRequest;
    setSyncStatus("syncing", "Synchro...");
    return existing.then((result) => {
      if (visibleSyncRequest === latestVisibleSyncRequest) setSyncStatus("ready", "Synchronisé");
      return result;
    }).catch((error) => {
      if (visibleSyncRequest === latestVisibleSyncRequest) setSyncStatus("error", "Synchro à vérifier");
      throw error;
    });
  }
  const request = executePostService(parameters).finally(() => postServiceInFlightReads.delete(dedupeKey));
  postServiceInFlightReads.set(dedupeKey, request);
  return request;
}

async function executePostService(parameters) {
  const { skipSessionToken = false, timeoutMs, background = false, __googleRetries, __forceAppsScript = false, ...payload } = parameters;
  const visibleSyncRequest = background ? 0 : ++latestVisibleSyncRequest;
  const updateVisibleSync = (state, message) => {
    if (visibleSyncRequest && visibleSyncRequest === latestVisibleSyncRequest) setSyncStatus(state, message);
  };
  updateVisibleSync("syncing", "Synchro...");
  const action = String(payload.action || "");
  const targetEndpoint = __forceAppsScript ? tariffConfig.endpoint : endpointForAction(action);
  if (!targetEndpoint) {
    updateVisibleSync("local", "Local");
    throw new Error("Service indisponible.");
  }
  if (navigator.onLine === false) {
    updateVisibleSync("error", "Hors ligne");
    throw new Error("Vous êtes hors ligne. Votre saisie reste sur la tablette et la synchronisation reprendra au retour du réseau.");
  }
  if (currentSessionToken && !payload.token && !skipSessionToken) payload.token = currentSessionToken;
  const isReadOnlyAction = action === "login" || action === "session" || action.startsWith("get");
  const maxAttempts = isReadOnlyAction || POST_SERVICE_RETRYABLE_ACTIONS.has(action) ? 2 : 1;
  const effectiveTimeoutMs = timeoutMs || POST_SERVICE_TIMEOUT_BY_ACTION[action] || POST_SERVICE_TIMEOUT_MS;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    // Le second essai de connexion dispose d'un delai plus long : le premier
    // appel peut simplement avoir servi a reveiller Apps Script.
    const attemptTimeoutMs = effectiveTimeoutMs + (
      attempt > 1 && (action === "login" || action === "session") ? 15000 : 0
    );
    const timeoutId = setTimeout(() => controller.abort(), attemptTimeoutMs);
    let response;
    let rawText;
    try {
      response = await fetch(targetEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: new URLSearchParams(payload).toString(),
        signal: controller.signal,
      });
      rawText = await response.text();
    } catch (error) {
      clearTimeout(timeoutId);
      const isTimeout = error?.name === "AbortError";
      // Une lecture qui a déjà occupé Google pendant 90 s ne doit pas repartir pour
      // 90 s supplémentaires. Les réponses non JSON restent retentées plus bas.
      const canRetryTimeout = action === "login" || action === "session"
        || action === "getAppData" || action === "getClientArticleStats" || action === "getDashboardStats"
        || action === "buildOffrePrixPdf" || action === "buildAdminPrenetPricesPdf";
      if (attempt < maxAttempts && (!isTimeout || canRetryTimeout)) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        continue;
      }
      updateVisibleSync("error", isTimeout ? "Délai dépassé" : "Hors ligne");
      throw new Error(
        isTimeout
          ? "Le serveur met trop de temps a repondre. Reessayez dans quelques instants."
          : "Connexion au service Google impossible. Verifiez la connexion internet puis reessayez."
      );
    }
    clearTimeout(timeoutId);
    let result;
    try {
      // Ancien nom de commercial remplace partout par son secteur (05/10/2026), y compris dans l'historique deja enregistre.
      result = JSON.parse(scrubLegacySectorNames(String(rawText)));
    } catch (error) {
      console.warn("Reponse Google non JSON", {
        status: response.status,
        action: payload.action,
        preview: rawText.slice(0, 300),
      });
      // Page d'erreur Google (doPost jamais execute) : jusqu'a 2 nouvelles tentatives.
      const googleErrorPage = response.status >= 400 || /unable to open the file|impossible d.ouvrir le fichier/i.test(rawText);
      if (googleErrorPage && (parameters.__googleRetries || 0) < 2) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        return executePostService({ ...parameters, __googleRetries: (parameters.__googleRetries || 0) + 1 });
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        continue;
      }
      updateVisibleSync("error", "Synchro à vérifier");
      throw new Error("Le service Google a renvoye une reponse invalide. Reconnectez-vous ou reessayez dans quelques instants.");
    }
    // Reponse de doGet ("Service Google actif") a une demande POST : Google a
    // perdu le resultat en route. L action a pu etre faite (ex: e-mail parti) :
    // on ne retente pas et on previent l utilisateur au lieu d afficher un faux succes.
    if (result && result.service && result.message === "Service Google actif.") {
      updateVisibleSync("error", "Synchro à vérifier");
      throw new Error("Réponse inattendue de Google : l’opération a peut-être été faite. Vérifiez avant de recommencer.");
    }
    if (!result.ok) {
      updateVisibleSync("error", "Synchro à vérifier");
      const serviceError = new Error(result.message || "Operation impossible.");
      serviceError.servicePayload = result;
      serviceError.serviceAction = payload.action;
      throw serviceError;
    }
    updateVisibleSync("ready", "Synchronisé");
    return result;
  }
  throw new Error("Connexion au service Google impossible. Verifiez la connexion internet puis reessayez.");
}

function applySecureAppData(result) {
  if (!result) return;
  const previousEndpoint = tariffConfig.endpoint || "";
  allClients = Array.isArray(result.appData?.clients) ? result.appData.clients : [];
  products = Array.isArray(result.appData?.products) ? result.appData.products : [];
  prenetClients = Array.isArray(result.prenetData?.clients) ? result.prenetData.clients : [];
  prenetDataMeta = {
    updatedAt: result.prenetData?.updatedAt || "",
    sourceFile: result.prenetData?.sourceFile || "",
  };
  localStatsData = result.stats || {};
  // Les stats client/article arrivent par leur propre appel : on ne les efface pas quand getAppData ne les contient pas.
  if (result.clientArticleStats?.available || !clientArticleStats360?.available) {
    clientArticleStats360 = result.clientArticleStats || clientArticleStats360 || { available: false, sourceFile: "", updatedAt: "", byClient: {} };
  }
  commercialStatsRowsCache = null;
  tariffConfig = {
    ...tariffConfig,
    ...(result.tariffConfig || {}),
    endpoint: previousEndpoint,
  };
  secureDataLoaded = true;
  populateProductRefs();
  renderPromotions();
}

async function refreshPrenetDataFromDrive() {
  if (!currentSessionToken || currentUser?.role !== "admin" || !adminPrenetRefresh) return;
  adminPrenetRefresh.disabled = true;
  adminPrenetRefresh.textContent = "Actualisation…";
  setAdminPrenetStatus("Lecture du dernier fichier Export_prix_net dans Drive…", "");
  try {
    const result = await postService({ action: "getAppData", token: currentSessionToken, forcePrenet: "1" });
    applySecureAppData(result);
    saveSecureDataCache(currentUser.id || "", result);
    selectedAdminPrenetClient = null;
    selectedAdminPrenetRefs = [];
    renderAdminPrenets();
    const clientCount = prenetClients.length;
    setAdminPrenetStatus(`✓ Prix nets actualisés : ${clientCount} client${clientCount > 1 ? "s" : ""} · ${prenetDataMeta.sourceFile || "fichier Drive"} · ${prenetDataMeta.updatedAt || "à l’instant"}`, "success");
  } catch (error) {
    setAdminPrenetStatus(error.message || "Actualisation des prix nets impossible.", "error");
  } finally {
    adminPrenetRefresh.disabled = false;
    adminPrenetRefresh.textContent = "Actualiser les prix nets";
  }
}

function secureDataCacheKey(userId) {
  return `${secureDataCachePrefix}${userId || "default"}`;
}

function saveSecureDataCache(userId, result) {
  if (!userId || !result?.appData) return;
  try {
    localStorage.setItem(secureDataCacheKey(userId), JSON.stringify({ savedAt: Date.now(), result }));
    sessionStorage.removeItem(secureDataCacheKey(userId));
  } catch (error) {
    // Cache local plein ou indisponible (mode privé) : l'app continue de fonctionner avec les
    // donnees deja chargees en memoire, simplement sans acceleration au prochain demarrage.
    try { localStorage.removeItem(secureDataCacheKey(userId)); } catch (cleanupError) {}
  }
}

function savePromotionConfigCache(userId, updatedTariffConfig) {
  if (!userId || !updatedTariffConfig) return;
  try {
    const key = secureDataCacheKey(userId);
    const cached = JSON.parse(localStorage.getItem(key) || "null");
    if (!cached?.result) return;
    cached.savedAt = Date.now();
    cached.result.tariffConfig = {
      ...(cached.result.tariffConfig || {}),
      ...updatedTariffConfig,
      endpoint: cached.result.tariffConfig?.endpoint || tariffConfig.endpoint || "",
    };
    localStorage.setItem(key, JSON.stringify(cached));
  } catch (error) {
    // Le cache local n'est qu'un accélérateur : s'il est invalide, Drive reste la source.
  }
}

function restoreSecureDataCache(userId) {
  try {
    const cached = JSON.parse(localStorage.getItem(secureDataCacheKey(userId)) || "null");
    if (!cached?.result || Date.now() - Number(cached.savedAt || 0) > secureDataCacheMaxAgeMs) return false;
    applySecureAppData(cached.result);
    return true;
  } catch (error) {
    localStorage.removeItem(secureDataCacheKey(userId));
    return false;
  }
}

async function loadSecureAppData(token, userId = "") {
  if (secureDataLoaded && allClients.length && products.length) return;
  // Le premier chargement peut être volumineux (clients, articles et prix nets).
  // Un seul appel long évite deux exécutions Apps Script concurrentes et les faux
  // messages « Session expirée » observés après le timeout court de 25 secondes.
  const result = await postService({ action: "getAppData", token });
  applySecureAppData(result);
  saveSecureDataCache(userId || currentUser?.id || "", result);
}

async function refreshSecureAppDataInBackground(token, userId) {
  try {
    const result = await postService({ action: "getAppData", token, background: true });
    applySecureAppData(result);
    saveSecureDataCache(userId || currentUser?.id || "", result);
    if (currentUser) {
      // (Appelait "filterClientsForUser", fonction inexistante : l'erreur etait
      // avalee et la liste des clients restait vide apres une connexion sans
      // cache -> recherche client vide, fiches client vides...)
      visibleClients = getClientsForUser(currentUser);
      populateProductRefs();
      renderDashboard(currentUser);
      renderDashboardSectorSwitch(currentUser);
      renderPromotions();
      if (selectedClient360) selectClient360(selectedClient360);
      // Si l'utilisateur a ouvert Statistiques ou Direction avant la fin de ce
      // chargement de fond (ex: juste après connexion, sans cache local), ces
      // vues se sont affichées avec des données vides, et le premier appel à
      // loadClientArticleStatsFromDrive() a pu échouer silencieusement (pas
      // encore de session token à ce moment-là). On les rafraîchit ici si
      // elles sont actuellement visibles : on retente le chargement des
      // statistiques clients si besoin (loadClientArticleStatsFromDrive gère
      // elle-même les appels redondants), puis on re-rend la vue.
      if (statsView && !statsView.classList.contains("is-hidden")) {
        if (!clientArticleStats360?.available) loadClientArticleStatsFromDrive().then(() => renderCommercialStats());
        renderCommercialStats();
      }
      if (adminDirectionView && !adminDirectionView.classList.contains("is-hidden")) {
        if (!clientArticleStats360?.available) loadClientArticleStatsFromDrive().then(() => renderAdminDirection());
        renderAdminDirection();
      }
    }
  } catch (error) {
    // La copie locale permet de continuer à travailler même si Google répond lentement.
  }
}

async function refreshPromotionsFromDrive(force = false) {
  if (!currentSessionToken || promotionsRefreshInProgress) return;
  if (!force && Date.now() - lastPromotionsRefreshAt < 10000) return;
  promotionsRefreshInProgress = true;
  lastPromotionsRefreshAt = Date.now();
  setPromotionsRefreshButtonsDisabled(true);
  if (promotionSendStatus) {
    promotionSendStatus.textContent = "Actualisation des promotions Drive…";
    promotionSendStatus.className = "tarif-send-status";
  }
  try {
    const result = await postService({ action: "getPromotions", token: currentSessionToken, forceDrive: force ? "1" : "" });
    if (!result?.ok || !result.tariffConfig) {
      throw new Error(result?.message || "Promotions Drive indisponibles.");
    }
    tariffConfig = {
      ...tariffConfig,
      ...result.tariffConfig,
      endpoint: tariffConfig.endpoint || result.tariffConfig.endpoint || "",
    };
    renderPromotions();
    savePromotionConfigCache(currentUser?.id || "", tariffConfig);
    if (promotionSendStatus) {
      const count = Number(result.promotionsCount || getPromotions().length || 0);
      promotionSendStatus.textContent = `Promotions Drive à jour (${count} fichier${count > 1 ? "s" : ""}).`;
      promotionSendStatus.classList.add("is-success");
    }
  } catch (error) {
    if (promotionSendStatus) {
      promotionSendStatus.textContent = "Impossible d'actualiser Drive pour l'instant. Dernière liste conservée.";
      promotionSendStatus.classList.add("is-warning");
    }
  } finally {
    promotionsRefreshInProgress = false;
    setPromotionsRefreshButtonsDisabled(false);
  }
}

function startPromotionsAutoRefresh() {
  if (promotionsAutoRefreshTimer || !currentSessionToken) return;
  promotionsAutoRefreshTimer = window.setInterval(() => {
    if (!promotionView || promotionView.classList.contains("is-hidden")) {
      stopPromotionsAutoRefresh();
      return;
    }
    refreshPromotionsFromDrive(true);
  }, 45000);
}

function stopPromotionsAutoRefresh() {
  if (!promotionsAutoRefreshTimer) return;
  window.clearInterval(promotionsAutoRefreshTimer);
  promotionsAutoRefreshTimer = null;
}

function clearSecureAppData() {
  const userId = currentUser?.id || "";
  if (userId) {
    sessionStorage.removeItem(secureDataCacheKey(userId));
    localStorage.removeItem(secureDataCacheKey(userId));
  }
  allClients = [];
  products = [];
  prenetClients = [];
  selectedAdminPrenetClient = null;
  selectedAdminPrenetRefs = [];
  localStatsData = {};
  clientArticleStats360 = { available: false, sourceFile: "", updatedAt: "", byClient: {} };
  prenetDataMeta = { updatedAt: "" };
  tariffConfig = { endpoint: tariffConfig.endpoint || "" };
  secureDataLoaded = false;
  populateProductRefs();
}

async function logoutCurrentSession() {
  const token = currentSessionToken;
  // Fermer immédiatement l'espace local. La révocation distante continue sans
  // bloquer le bouton si Apps Script est lent ou momentanément indisponible.
  showLogin();
  if (token) postService({ action: "logout", token, timeoutMs: 2500, skipSessionToken: true, background: true }).catch(() => {});
}

// Chaque clic (selection client, produit ajoute...) declenchait auparavant un appel reseau
// immediat et independant vers Apps Script. Avec plusieurs commerciaux actifs en meme temps,
// ces appels s'empilaient en parallele et grignotaient le quota d'executions simultanees du
// script, provoquant des 503 et des lenteurs sur les autres actions (stats, commandes, session).
// On les met desormais en file et on les envoie un par un : rien n'est perdu, mais on ne
// sature plus le serveur de requetes concurrentes pour de simples logs d'activite.
let activityLogQueue = Promise.resolve();
function recordActivity(type, detail = "") {
  if (!currentSessionToken || currentUser?.role === "admin") return;
  const token = currentSessionToken;
  activityLogQueue = activityLogQueue
    .then(() => postService({ action: "logActivity", token, type, detail, background: true }))
    .catch(() => {});
}

function setDisplayMode(mode) {
  const tablet = mode === "tablet";
  document.body.classList.toggle("tablet-mode", tablet);
  document.body.classList.remove("tablet-menu-open");
  localStorage.setItem(displayModeStorageKey, tablet ? "tablet" : "pc");
  displayModeToggle.textContent = tablet ? "Mode PC" : "Mode tablette";
  placeHeaderActionsForNavigation();
  if (tabletMenuToggle) tabletMenuToggle.setAttribute("aria-expanded", "false");
}

function toggleDisplayMode() {
  setDisplayMode(document.body.classList.contains("tablet-mode") ? "pc" : "tablet");
}

function usesCompactNavigation() {
  return document.body.classList.contains("tablet-mode") || window.matchMedia("(max-width: 860px)").matches;
}

function placeHeaderActionsForNavigation() {
  if (!headerActions || !appHeader || !appTabs) return;
  const compact = usesCompactNavigation();
  const target = compact ? appTabs : appHeader;
  if (headerActions.parentElement !== target) target.appendChild(headerActions);
}

function setTabletMenuOpen(open) {
  placeHeaderActionsForNavigation();
  const shouldOpen = Boolean(open) && usesCompactNavigation();
  document.body.classList.toggle("tablet-menu-open", shouldOpen);
  if (tabletMenuToggle) {
    tabletMenuToggle.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
    tabletMenuToggle.setAttribute("aria-label", shouldOpen ? "Fermer le menu" : "Ouvrir le menu");
  }
}

function toggleTabletMenu() {
  setTabletMenuOpen(!document.body.classList.contains("tablet-menu-open"));
}

function setThemeMode(mode) {
  const dark = mode === "dark";
  document.body.classList.toggle("dark-theme", dark);
  localStorage.setItem(themeStorageKey, dark ? "dark" : "light");
  if (themeToggle) themeToggle.textContent = dark ? "Mode clair" : "Mode sombre";
}

function toggleThemeMode() {
  setThemeMode(document.body.classList.contains("dark-theme") ? "light" : "dark");
}

function isSessionError(error) {
  const message = normalize(error?.message || "");
  // Une panne réseau ou une réponse Google invalide ne déconnecte plus l'utilisateur.
  // Seul le backend peut déclarer explicitement le jeton invalide.
  return error?.servicePayload?.sessionExpired === true
    || message.includes("session expire")
    || message.includes("session invalide")
    || message.includes("jeton invalide");
}

function expireCurrentSession(message = "Votre session a expiré. Reconnectez-vous.") {
  const previousId = currentUser?.id || loginId.value || "";
  showLogin();
  loginId.value = previousId;
  loginError.textContent = message;
  loginError.className = "login-error";
  requestAnimationFrame(() => loginPassword.focus());
}

async function loadAdminLogs() {
  if (currentUser?.role !== "admin") return;
  if (isLocalAdminSession()) {
    if (adminLogStatus) adminLogStatus.textContent = "Mode admin local";
    renderAdminDashboard();
    return;
  }
  adminLogStatus.textContent = "Actualisation…";
  refreshAdminLogs.disabled = true;
  try {
    const [result, expenseResult] = await Promise.all([
      postService({ action: "getAdminLogs", token: currentSessionToken }),
      postService({ action: "getExpenseReports", token: currentSessionToken }),
    ]);
    adminLogsCache = (result.logs || []).filter((log) => log.userId !== "admin");
    adminExpenseReportsCache = expenseResult.reports || [];
    renderAdminScopeOptions(adminLogsCache, adminExpenseReportsCache);
    renderAdminDashboard();
    adminLogStatus.textContent = "À jour";
  } catch (error) {
    if (isSessionError(error)) {
      expireCurrentSession("Votre session admin a expiré. Reconnectez-vous pour charger le journal.");
      return;
    }
    adminLogStatus.textContent = "Erreur d’actualisation";
    if (adminSendHistoryBody) adminSendHistoryBody.innerHTML = '<tr><td colspan="5" class="admin-empty">Impossible de charger l’historique. Reconnectez-vous.</td></tr>';
    adminActivityFeed.innerHTML = '<div class="admin-empty">Impossible de charger le journal. Reconnectez-vous.</div>';
    adminExpenseBody.innerHTML = '<tr><td colspan="7" class="admin-empty">Impossible de charger les frais. Reconnectez-vous.</td></tr>';
    if (adminSampleBody) adminSampleBody.innerHTML = '<tr><td colspan="5" class="admin-empty">Impossible de charger les demandes d’échantillons. Reconnectez-vous.</td></tr>';
  } finally {
    refreshAdminLogs.disabled = false;
  }
}

function renderAdminScopeOptions(logs, expenseReports = []) {
  const selected = adminScopeFilter.value || "all";
  const options = [{ value: "all", label: "Tous les commerciaux" }];
  const users = new Map();
  adminCommercials.forEach((commercial) => {
    users.set(commercial.id, commercial.name);
  });
  [...logs, ...expenseReports].forEach((item) => {
    if (item.userId && !users.has(item.userId)) users.set(item.userId, item.userName || item.userId);
  });
  [...users.entries()].sort((a, b) => a[1].localeCompare(b[1], "fr")).forEach(([id, name]) => options.push({ value: `user:${id}`, label: name }));
  adminScopeFilter.innerHTML = options.map((option) => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join("");
  adminScopeFilter.value = options.some((option) => option.value === selected) ? selected : "all";
}

function getFilteredAdminLogs() {
  const scope = adminScopeFilter.value || "all";
  const resetAt = Number(localStorage.getItem(adminResetKey) || 0);
  const recentLogs = resetAt ? adminLogsCache.filter((log) => parseFrenchDateTime(log.date) >= resetAt) : adminLogsCache;
  if (scope === "all") return recentLogs;
  if (scope.startsWith("user:")) return recentLogs.filter((log) => log.userId === scope.slice(5));
  if (scope.startsWith("sector:")) return recentLogs.filter((log) => String(log.sectors || "").includes(scope.slice(7)));
  return recentLogs;
}

function getFilteredAdminExpenses() {
  const scope = adminScopeFilter.value || "all";
  if (scope === "all") return adminExpenseReportsCache;
  if (scope.startsWith("user:")) return adminExpenseReportsCache.filter((report) => report.userId === scope.slice(5));
  if (scope.startsWith("sector:")) return adminExpenseReportsCache.filter((report) => String(report.sectors || "").includes(scope.slice(7)));
  return adminExpenseReportsCache;
}

function parseSampleLogDetail(log = {}) {
  const detail = String(log.detail || "");
  const cleanDetail = detail.replace(/\s+-\s+envoy[ée].*$/i, "");
  const [clientPart, refsPart = ""] = cleanDetail.split(/\s+-\s+(.+)/);
  const refs = refsPart
    .split(/\s*,\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({ ref: part, designation: "", qty: "" }));
  return {
    id: `log:${log.date}:${log.userId}:${detail}`,
    date: log.date || "-",
    timestamp: parseFrenchDateTime(log.date || "") || 0,
    userId: log.userId || "",
    userName: log.userName || log.userId || "-",
    sectors: log.sectors || "-",
    clientName: clientPart || detail || "-",
    clientCode: "",
    sector: log.sectors || "-",
    lines: refs.length ? refs : [{ ref: detail || "-", designation: "", qty: "" }],
    source: "log",
  };
}

function sampleHistoryMatchesAdminScope(item = {}) {
  const scope = adminScopeFilter.value || "all";
  if (scope === "all") return true;
  if (scope.startsWith("user:")) return item.userId === scope.slice(5);
  if (scope.startsWith("sector:")) return String(item.sectors || item.sector || "").includes(scope.slice(7));
  return true;
}

function getAdminSampleRows() {
  const logRows = getFilteredAdminLogs()
    .filter((log) => normalize(log.type || "").includes("echantillon"))
    .map(parseSampleLogDetail);

  const localRows = getAllLocalSampleHistory()
    .filter(sampleHistoryMatchesAdminScope)
    .map((item) => ({
      ...item,
      timestamp: item.timestamp ? Date.parse(item.timestamp) || 0 : 0,
      source: "local",
    }));

  const rows = [...localRows, ...logRows];
  const seen = new Set();
  return rows
    .filter((row) => {
      const key = normalize([
        row.userId,
        row.userName,
        row.clientName,
        row.date,
        (row.lines || []).map((line) => line.ref).join(","),
      ].join("|"));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

function incrementMap(map, key, amount = 1) {
  const cleanKey = String(key || "-").trim() || "-";
  map.set(cleanKey, (map.get(cleanKey) || 0) + amount);
}

function topMapEntries(map, limit = 5) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr", { numeric: true }))
    .slice(0, limit);
}

function analyzeAdminSampleRows(rows = getAdminSampleRows()) {
  const bySector = new Map();
  const byCommercial = new Map();
  const byClient = new Map();
  const byReference = new Map();
  let referenceCount = 0;
  let quantityCount = 0;

  rows.forEach((row) => {
    const lines = Array.isArray(row.lines) && row.lines.length ? row.lines : [{ ref: "-" }];
    incrementMap(bySector, row.sectors || row.sector || "-");
    incrementMap(byCommercial, row.userName || row.userId || "-");
    incrementMap(byClient, row.clientName || "-");
    lines.forEach((line) => {
      const qty = Math.max(1, Number(line.qty) || 1);
      referenceCount += 1;
      quantityCount += qty;
      incrementMap(byReference, line.ref || "-", qty);
    });
  });

  return {
    requests: rows.length,
    references: referenceCount,
    quantity: quantityCount,
    bySector: topMapEntries(bySector),
    byCommercial: topMapEntries(byCommercial),
    byClient: topMapEntries(byClient),
    byReference: topMapEntries(byReference),
  };
}

function renderAdminSampleAnalysis() {
  if (!adminSampleAnalysis) return;
  const rows = getAdminSampleRows();
  const analysis = analyzeAdminSampleRows(rows);
  if (!rows.length) {
    adminSampleAnalysis.innerHTML = '<div class="admin-empty compact-empty">Aucune donnée à analyser sur ce filtre.</div>';
    return;
  }
  const renderList = (title, entries, suffix = "") => `
    <article>
      <strong>${escapeHtml(title)}</strong>
      ${entries.length
        ? `<ol>${entries.map(([label, count]) => `<li><span>${escapeHtml(label)}</span><b>${escapeHtml(formatNumber(count))}${suffix}</b></li>`).join("")}</ol>`
        : '<small>Aucune donnée</small>'}
    </article>
  `;
  adminSampleAnalysis.innerHTML = `
    <article class="admin-sample-analysis-kpi"><span>Demandes</span><strong>${escapeHtml(formatNumber(analysis.requests))}</strong></article>
    <article class="admin-sample-analysis-kpi"><span>Références</span><strong>${escapeHtml(formatNumber(analysis.references))}</strong></article>
    <article class="admin-sample-analysis-kpi"><span>Quantités</span><strong>${escapeHtml(formatNumber(analysis.quantity))}</strong></article>
    ${renderList("Par secteur", analysis.bySector)}
    ${renderList("Par commercial", analysis.byCommercial)}
    ${renderList("Clients les plus demandeurs", analysis.byClient)}
    ${renderList("Références les plus demandées", analysis.byReference, " ex.")}
  `;
}

function exportAdminSampleRows() {
  const rows = getAdminSampleRows();
  if (!rows.length) {
    window.alert("Aucune demande d'échantillon à exporter sur ce filtre.");
    return;
  }
  const csvRows = [[
    "Date",
    "Commercial",
    "Secteur commercial",
    "Client",
    "Code client",
    "Secteur client",
    "Référence",
    "Désignation",
    "Quantité",
    "Commentaire",
    "Source",
  ]];
  rows.forEach((row) => {
    const lines = Array.isArray(row.lines) && row.lines.length ? row.lines : [{ ref: "" }];
    lines.forEach((line) => {
      csvRows.push([
        row.date || "",
        row.userName || row.userId || "",
        row.sectors || "",
        row.clientName || "",
        row.clientCode || "",
        row.sector || "",
        line.ref || "",
        line.designation || "",
        line.qty || "",
        line.comment || "",
        row.source || "",
      ]);
    });
  });
  downloadCsv(`echantillons-admin-${todayInputDate()}.csv`, csvRows);
  recordActivity("Export échantillons admin", `${rows.length} demande(s) exportée(s)`);
}

function parseFrenchDateTime(value = "") {
  const match = String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return 0;
  const [, day, month, year, hour, minute, second] = match;
  return new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)).getTime();
}

function resetAdminLogDisplay() {
  localStorage.setItem(adminResetKey, String(Date.now()));
  renderAdminDashboard();
  adminLogStatus.textContent = "Affichage remis à zéro";
}

function adminActionClass(type = "") {
  const cleanType = normalize(type);
  if (cleanType.includes("commande")) return "is-order";
  if (cleanType.includes("prix")) return "is-price";
  if (cleanType.includes("document")) return "is-document";
  if (cleanType.includes("connexion")) return "is-login";
  return "is-navigation";
}

function renderAdminDashboard() {
  const logs = getFilteredAdminLogs();
  const counts = logs.reduce((result, log) => {
    const type = log.type || "Activité";
    result[type] = (result[type] || 0) + 1;
    return result;
  }, {});

  adminActivityCount.textContent = String(logs.length);
  adminOrderCount.textContent = String(logs.filter((log) => normalize(log.type || "").includes("commande")).length);
  adminDocumentCount.textContent = String(logs.filter((log) => normalize(log.type || "").includes("document")).length);
  adminClientCount.textContent = String(logs.filter((log) => normalize(log.type || "").includes("client")).length);
  adminNoteCount.textContent = String(logs.filter((log) => normalize(log.type || "").includes("note")).length);
  adminReminderCount.textContent = String(logs.filter((log) => normalize(log.type || "").includes("relance")).length);
  renderAdminExpenses();
  renderAdminSampleRequests();

  adminActivityFeed.innerHTML = logs.length
    ? logs.slice(0, 40).map((log) => `
      <article class="admin-feed-item">
        <div class="admin-feed-top">
          <span class="admin-action-badge ${adminActionClass(log.type)}">${escapeHtml(log.type || "Activité")}</span>
          <small>${escapeHtml(log.date || "-")}</small>
        </div>
        <strong>${escapeHtml(log.userName || log.userId || "-")}</strong>
        <p>${escapeHtml(log.detail || "-")}</p>
        <small>${escapeHtml(log.sectors || "-")}</small>
      </article>`).join("")
    : '<div class="admin-empty">Aucune activité sur ce filtre.</div>';

  renderAdminSendHistory();
}

function getSendHistoryCategory(type = "") {
  return SEND_HISTORY_CATEGORY_BY_TYPE[type] || null;
}

function getFilteredSendHistory() {
  const logs = getFilteredAdminLogs()
    .map((log) => ({ ...log, sendCategory: getSendHistoryCategory(log.type) }))
    .filter((log) => log.sendCategory);
  const sorted = [...logs].sort((a, b) => parseFrenchDateTime(b.date) - parseFrenchDateTime(a.date));
  if (adminSendHistoryCategoryFilter === "all") return sorted;
  return sorted.filter((log) => log.sendCategory === adminSendHistoryCategoryFilter);
}

function renderAdminSendHistory() {
  if (!adminSendHistoryBody) return;
  const rows = getFilteredSendHistory();
  if (adminSendHistoryTotal) adminSendHistoryTotal.textContent = `${rows.length} envoi${rows.length > 1 ? "s" : ""}`;
  if (adminSendHistoryFilters) {
    adminSendHistoryFilters.querySelectorAll(".send-history-tag").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.category === adminSendHistoryCategoryFilter);
    });
  }
  adminSendHistoryBody.innerHTML = rows.length ? rows.map((log) => `
    <tr>
      <td>${escapeHtml(log.date || "-")}</td>
      <td><strong>${escapeHtml(log.userName || log.userId || "-")}</strong></td>
      <td>${escapeHtml(log.sectors || "-")}</td>
      <td><span class="send-history-badge tag-${log.sendCategory}">${escapeHtml(SEND_HISTORY_CATEGORY_LABELS[log.sendCategory] || log.sendCategory)}</span></td>
      <td>${escapeHtml(log.detail || "-")}</td>
    </tr>`).join("") : '<tr><td colspan="5" class="admin-empty">Aucun envoi enregistré pour ce filtre.</td></tr>';
}

function renderAdminSampleRequests() {
  if (!adminSampleBody) return;
  const rows = getAdminSampleRows();
  if (adminSampleCount) adminSampleCount.textContent = String(rows.length);
  if (adminSampleTotal) adminSampleTotal.textContent = `${rows.length} demande${rows.length > 1 ? "s" : ""}`;
  renderAdminSampleAnalysis();
  adminSampleBody.innerHTML = rows.length ? rows.map((row) => `
    <tr>
      <td>${escapeHtml(row.date || "-")}</td>
      <td><strong>${escapeHtml(row.userName || row.userId || "-")}</strong></td>
      <td>${escapeHtml(row.sectors || row.sector || "-")}</td>
      <td><strong>${escapeHtml(row.clientName || "-")}</strong><br><small>${escapeHtml(row.clientCode || "")}</small></td>
      <td>
        <details class="admin-expense-details admin-sample-details" open>
          <summary>${escapeHtml((row.lines || []).length)} référence${(row.lines || []).length > 1 ? "s" : ""}</summary>
          <ul>
            ${(row.lines || []).map((line) => `
              <li>
                <strong>${escapeHtml(line.ref || "-")}${line.qty ? ` x${escapeHtml(line.qty)}` : ""}</strong>
                <span>${escapeHtml(line.designation || line.comment || "")}</span>
              </li>
            `).join("")}
          </ul>
        </details>
      </td>
    </tr>
  `).join("") : '<tr><td colspan="5" class="admin-empty">Aucune demande d’échantillon enregistrée sur ce filtre.</td></tr>';
}

function renderAdminExpenses() {
  const reports = getFilteredAdminExpenses();
  const total = reports.reduce((sum, report) => sum + (Number(report.totals?.refund) || 0), 0);
  adminExpenseCount.textContent = String(reports.length);
  adminExpenseTotal.textContent = formatter.format(roundMoney(total));
  adminExpenseBody.innerHTML = reports.length ? reports.map((report) => {
    const lines = Array.isArray(report.lines) ? report.lines : [];
    const lineDetails = lines.length ? `
      <details class="admin-expense-details">
        <summary>${lines.length} ligne${lines.length > 1 ? "s" : ""}</summary>
        <ul>
          ${lines.map((line) => `
            <li>
              <strong>${escapeHtml(line.date || "-")} · ${escapeHtml(line.type || "-")}</strong>
              <span>${escapeHtml(line.precision || "Sans précision")}</span>
              <em>${escapeHtml(formatter.format(roundMoney(line.refund || 0)))} / ${escapeHtml(formatter.format(roundMoney(line.amount || 0)))} TTC${line.receiptName ? ` · justificatif : ${escapeHtml(line.receiptName)}` : ""}</em>
            </li>
          `).join("")}
        </ul>
      </details>
    ` : "Aucune ligne";
    return `
      <tr>
        <td>${escapeHtml(report.updatedAt || report.createdAt || "-")}</td>
        <td><strong>${escapeHtml(report.userName || report.userId || "-")}</strong></td>
        <td>${escapeHtml(report.sectors || "-")}</td>
        <td><span class="admin-action-badge ${normalize(report.status || "").includes("envoye") ? "is-document" : "is-navigation"}">${escapeHtml(report.status || "Enregistré")}</span></td>
        <td><strong>${escapeHtml(report.title || "Note de frais")}</strong><br><small>${escapeHtml(report.note || "")}</small></td>
        <td><strong>${escapeHtml(formatter.format(roundMoney(report.totals?.refund || 0)))}</strong><br><small>TVA ${escapeHtml(formatter.format(roundMoney(report.totals?.vat || 0)))}</small></td>
        <td>${lineDetails}</td>
        <td class="admin-expense-action-cell"><button class="icon-button admin-expense-delete" type="button" data-delete-admin-expense="${escapeHtml(report.id || "")}" aria-label="Supprimer cette note de frais">&times;</button></td>
      </tr>
    `;
  }).join("") : '<tr><td colspan="8" class="admin-empty">Aucune note de frais enregistrée pour ce filtre.</td></tr>';
}

async function deleteAdminExpenseReport(reportId) {
  const report = adminExpenseReportsCache.find((item) => item.id === reportId);
  if (!report) return;
  const title = report.title || "Note de frais";
  if (!window.confirm(`Supprimer définitivement la note de frais "${title}" ?`)) return;
  const previousReports = adminExpenseReportsCache.slice();
  adminExpenseReportsCache = adminExpenseReportsCache.filter((item) => item.id !== reportId);
  renderAdminDashboard();
  try {
    await postService({ action: "deleteExpenseReport", token: currentSessionToken, id: reportId });
    recordActivity("Note de frais supprimée", `${report.userName || report.userId || "-"} - ${title}`);
  } catch (error) {
    adminExpenseReportsCache = previousReports;
    renderAdminDashboard();
    window.alert(error.message || "Impossible de supprimer cette note de frais. Réessayez dans quelques instants.");
  }
}

function getSectorStats(sector) {
  const key = normalizeStatsSector(sector);
  const stats = dashboardStatsOverride || localStatsData || {};
  return stats.bySector?.[key] || stats.bySector?.[sector] || null;
}

function sumCommercialStat(commercial, getter) {
  return commercial.sectors.reduce((sum, sector) => sum + (Number(getter(getSectorStats(sector), sector)) || 0), 0);
}

function saveDashboardStatsCache() {
  if (!dashboardStatsOverride) return;
  try {
    localStorage.setItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`, JSON.stringify({
      savedAt: Date.now(),
      sourceFile: dashboardStatsOverride.sourceFile || "",
      updatedAt: dashboardStatsOverride.updatedAt || "",
      stats: dashboardStatsOverride,
    }));
    sessionStorage.removeItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`);
  } catch (error) {
    try { localStorage.removeItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`); } catch (cleanupError) {}
  }
}

function restoreDashboardStatsCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`) || "null");
    if (!cached?.stats || Date.now() - Number(cached.savedAt || 0) > dashboardStatsCacheMaxAgeMs) return false;
    dashboardStatsOverride = cached.stats;
    return true;
  } catch (error) {
    localStorage.removeItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`);
    return false;
  }
}

function clearDashboardStatsCache() {
  dashboardStatsOverride = null;
  try {
    localStorage.removeItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`);
    sessionStorage.removeItem(`${dashboardStatsCacheKey}:${currentUser?.id || "anonymous"}`);
  } catch (error) {}
}

function getFirstSectorRank(commercial) {
  const raw = normalize(commercial.sectors?.[0] || commercial.sector || commercial.name || "");
  if (raw.includes("purecrea") || raw.includes("purcrea")) return 90;
  if (raw.includes("belgique")) return 91;
  const match = raw.match(/(\d+)/);
  return match ? Number(match[1]) : 999;
}

function getGoalByLabel(sectorStats, text) {
  return (sectorStats?.goals || []).find((goal) => normalize(goal.label || "").includes(normalize(text)));
}

function sumCommercialGoal(commercial, label, key = "current") {
  return getCommercialObjectiveSectors(commercial).reduce((sum, sector) => sum + (Number(getGoalByLabel(getSectorStats(sector), label)?.[key]) || 0), 0);
}

function getCommercialRevenueSectors(commercial) {
  return (commercial.revenueSectors || commercial.sectors || []).map(normalizeStatsSector);
}

function getCommercialObjectiveSectors(commercial) {
  return (commercial.objectiveSectors || commercial.sectors || []).map(normalizeStatsSector);
}

function sumCommercialRevenue(commercial) {
  return getCommercialRevenueSectors(commercial).reduce((sum, sector) => sum + (Number(getSectorStats(sector)?.kpis?.revenue) || 0), 0);
}

function sumCommercialObjectiveStat(commercial, key) {
  return getCommercialObjectiveSectors(commercial).reduce((sum, sector) => sum + (Number(getSectorStats(sector)?.kpis?.[key]) || 0), 0);
}

function formatAdminDelta(value) {
  const rounded = roundMoney(Number(value) || 0);
  const className = rounded >= 0 ? "is-positive" : "is-negative";
  const sign = rounded > 0 ? "+" : "";
  return `<strong class="admin-stat-delta ${className}">${escapeHtml(`${sign}${wholeCurrencyFormatter.format(rounded)}`)}</strong>`;
}

function getAdminStatsMonthLabel(stats) {
  const sectorStats = Object.values(stats.bySector || {})[0] || {};
  const label = sectorStats.kpis?.objectiveMonthLabel || "";
  if (!label) return "Juillet 2026";
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function isAdminRevenueSector(sector) {
  const clean = normalizeStatsSector(sector);
  return /^Secteur [0-9]+A?$/.test(clean);
}

function getAdminTotalRevenueFromDrive(stats) {
  if (stats.sectorRevenue && Object.keys(stats.sectorRevenue).length) {
    return Object.entries(stats.sectorRevenue).reduce((sum, [sector, revenue]) => {
      if (!isAdminRevenueSector(sector)) return sum;
      return sum + (Number(revenue) || 0);
    }, 0);
  }
  return Object.entries(stats.bySector || {}).reduce((sum, [sector, sectorStats]) => {
    if (!isAdminRevenueSector(sector)) return sum;
    return sum + (Number(sectorStats?.kpis?.revenue) || 0);
  }, 0);
}

function getAssignedAdminSectors() {
  return new Set(adminCommercials.flatMap((commercial) => getCommercialRevenueSectors(commercial)));
}

function buildUnassignedAdminStatsRow(stats) {
  const assigned = getAssignedAdminSectors();
  const entries = Object.entries(stats.sectorRevenue || {})
    .map(([sector, revenue]) => ({ sector: normalizeStatsSector(sector), revenue: Number(revenue) || 0 }))
    .filter((item) => item.sector && isAdminRevenueSector(item.sector) && !assigned.has(item.sector) && item.revenue);
  if (!entries.length) return null;
  const revenue = entries.reduce((sum, item) => sum + item.revenue, 0);
  return {
    commercial: { name: "Autres secteurs", sectors: entries.map((item) => item.sector).sort((a, b) => getFirstSectorRank({ sectors: [a] }) - getFirstSectorRank({ sectors: [b] })) },
    revenue,
    monthlyObjective: 0,
    monthDelta: revenue,
    ytdObjective: 0,
    ytdActual: 0,
    previousYtd: 0,
    ytdDelta: 0,
    ok: true,
    detail: "Secteurs présents dans le fichier CA mais sans compte commercial dédié sur le site",
    isUnassigned: true,
  };
}

function renderAdminCheckingError() {
  if (checkingStatus) checkingStatus.textContent = "Erreur Drive";
  if (adminCheckingBody) {
    adminCheckingBody.innerHTML = '<tr><td colspan="8" class="admin-empty">Impossible de charger les statistiques Drive. Reconnectez-vous puis réessayez.</td></tr>';
  }
}

function renderAdminChecking() {
  if (!adminCheckingBody) return;
  const stats = dashboardStatsOverride || localStatsData || {};
  const rows = [...adminCommercials].sort((a, b) => getFirstSectorRank(a) - getFirstSectorRank(b)).map((commercial) => {
    const missing = [];
    const sectorStatuses = commercial.sectors.map((sector) => {
      const sectorStats = getSectorStats(sector);
      if (!sectorStats) {
        missing.push(`${sector} sans données Drive`);
        return { sector, ok: false };
      }
      const kpis = sectorStats.kpis || {};
      const hasMonthObjective = Number(kpis.monthlyObjective) > 0;
      const hasYtdObjective = Number(kpis.ytdObjective) > 0;
      const hasPreviousYtd = (sectorStats.goals || []).some((goal) => normalize(goal.label || "").includes("comparaison n-1") && Number(goal.target) > 0);
      if (!hasMonthObjective) missing.push(`${sector} objectif mois absent`);
      if (!hasYtdObjective) missing.push(`${sector} objectif cumulé absent`);
      if (!hasPreviousYtd) missing.push(`${sector} N-1 cumulé absent`);
      return { sector, ok: hasMonthObjective && hasYtdObjective && hasPreviousYtd };
    });
    const revenue = sumCommercialRevenue(commercial);
    const monthlyObjective = sumCommercialObjectiveStat(commercial, "monthlyObjective");
    const ytdObjective = sumCommercialObjectiveStat(commercial, "ytdObjective");
    const ytdActual = sumCommercialGoal(commercial, "projection", "current");
    const previousYtd = sumCommercialGoal(commercial, "comparaison n-1", "target");
    const monthDelta = revenue - monthlyObjective;
    const ytdDelta = ytdActual - previousYtd;
    const ok = sectorStatuses.every((item) => item.ok) && monthDelta >= 0 && ytdDelta >= 0;
    return { commercial, revenue, monthlyObjective, monthDelta, ytdObjective, ytdActual, previousYtd, ytdDelta, ok, detail: missing.join(" · ") };
  });
  const unassignedRow = buildUnassignedAdminStatsRow(stats);
  if (unassignedRow) rows.push(unassignedRow);

  const warnCount = rows.filter((row) => !row.ok && !row.isUnassigned).length;
  const revenueTotal = getAdminTotalRevenueFromDrive(stats);
  const assignedRows = rows.filter((row) => !row.isUnassigned);
  const monthlyObjectiveTotal = assignedRows.reduce((sum, row) => sum + (Number(row.monthlyObjective) || 0), 0);
  const monthDeltaTotal = revenueTotal - monthlyObjectiveTotal;
  const ytdObjectiveTotal = assignedRows.reduce((sum, row) => sum + (Number(row.ytdObjective) || 0), 0);
  const ytdActualTotal = assignedRows.reduce((sum, row) => sum + (Number(row.ytdActual) || 0), 0);
  const previousYtdTotal = assignedRows.reduce((sum, row) => sum + (Number(row.previousYtd) || 0), 0);
  const ytdDeltaTotal = ytdActualTotal - previousYtdTotal;
  const objectiveRate = monthlyObjectiveTotal > 0 ? (revenueTotal / monthlyObjectiveTotal) * 100 : 0;
  const objectiveProgress = Math.max(0, Math.min(100, objectiveRate));
  const teamGoalRows = assignedRows.filter((row) => Number(row.monthlyObjective) > 0);
  const teamGoalReached = teamGoalRows.filter((row) => Number(row.revenue) >= Number(row.monthlyObjective)).length;
  const teamGoalRate = teamGoalRows.length ? (teamGoalReached / teamGoalRows.length) * 100 : 0;
  const teamGoalRemaining = Math.max(0, teamGoalRows.length - teamGoalReached);
  if (checkingOkCount) checkingOkCount.textContent = String(rows.length);
  if (checkingWarnCount) checkingWarnCount.textContent = String(warnCount);
  checkingRevenueTotal.textContent = wholeCurrencyFormatter.format(roundMoney(revenueTotal));
  if (checkingObjectiveRate) checkingObjectiveRate.textContent = `${objectiveRate.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
  if (checkingObjectiveTrend) {
    checkingObjectiveTrend.textContent = monthDeltaTotal >= 0 ? "Objectif atteint" : `${wholeCurrencyFormatter.format(roundMoney(Math.abs(monthDeltaTotal)))} à réaliser`;
    checkingObjectiveTrend.classList.toggle("is-positive", monthDeltaTotal >= 0);
  }
  if (checkingObjectiveProgress) checkingObjectiveProgress.setAttribute("aria-valuenow", String(Math.round(objectiveProgress)));
  if (checkingObjectiveProgressBar) checkingObjectiveProgressBar.style.width = `${objectiveProgress}%`;
  if (checkingObjectiveDetail) checkingObjectiveDetail.textContent = `${wholeCurrencyFormatter.format(roundMoney(revenueTotal))} réalisés sur ${wholeCurrencyFormatter.format(roundMoney(monthlyObjectiveTotal))}`;
  if (checkingTeamGoalCount) checkingTeamGoalCount.textContent = `${teamGoalReached} / ${teamGoalRows.length}`;
  if (checkingTeamGoalBadge) {
    checkingTeamGoalBadge.textContent = teamGoalReached === teamGoalRows.length && teamGoalRows.length ? "Toute l'équipe" : `${teamGoalRemaining} à accompagner`;
    checkingTeamGoalBadge.classList.toggle("is-positive", teamGoalReached === teamGoalRows.length && teamGoalRows.length > 0);
  }
  if (checkingTeamGoalProgress) checkingTeamGoalProgress.setAttribute("aria-valuenow", String(Math.round(teamGoalRate)));
  if (checkingTeamGoalProgressBar) checkingTeamGoalProgressBar.style.width = `${Math.max(0, Math.min(100, teamGoalRate))}%`;
  if (checkingTeamGoalDetail) checkingTeamGoalDetail.textContent = `${teamGoalRate.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % de l'équipe a atteint son objectif mensuel`;
  if (checkingSource) checkingSource.textContent = getAdminStatsMonthLabel(stats);
  checkingUpdatedAt.textContent = getAdminStatsMonthLabel(stats);
  checkingStatus.textContent = warnCount ? `${warnCount} à surveiller` : "Tout est OK";

  adminCheckingBody.innerHTML = rows.map((row) => `
    <tr>
      <td><strong>${escapeHtml(row.commercial.name)}</strong></td>
      <td>${escapeHtml(row.commercial.sectors.join(" + "))}</td>
      <td><strong>${escapeHtml(wholeCurrencyFormatter.format(roundMoney(row.revenue)))}</strong></td>
      <td>${row.isUnassigned ? "Non affecté" : escapeHtml(row.monthlyObjective ? wholeCurrencyFormatter.format(roundMoney(row.monthlyObjective)) : "--")}</td>
      <td>${row.isUnassigned ? "Inclus total" : formatAdminDelta(row.monthDelta)}</td>
      <td>${row.isUnassigned ? escapeHtml(row.detail) : `${escapeHtml(row.ytdObjective ? wholeCurrencyFormatter.format(roundMoney(row.ytdObjective)) : "--")}<small>${row.ytdActual ? `Actuel ${escapeHtml(wholeCurrencyFormatter.format(roundMoney(row.ytdActual)))}` : ""}</small>`}</td>
      <td>${row.isUnassigned ? "--" : escapeHtml(row.previousYtd ? wholeCurrencyFormatter.format(roundMoney(row.previousYtd)) : "--")}</td>
      <td>${row.isUnassigned ? "--" : (row.previousYtd ? formatAdminDelta(row.ytdDelta) : "--")}</td>
    </tr>
  `).join("");
  if (adminCheckingTotal) {
    adminCheckingTotal.innerHTML = `
      <tr>
        <td><strong>Total équipe</strong></td>
        <td>${escapeHtml(`${assignedRows.length} commerciaux · tous secteurs`)}</td>
        <td><strong>${escapeHtml(wholeCurrencyFormatter.format(roundMoney(revenueTotal)))}</strong></td>
        <td>${escapeHtml(wholeCurrencyFormatter.format(roundMoney(monthlyObjectiveTotal)))}</td>
        <td>${formatAdminDelta(monthDeltaTotal)}</td>
        <td>${escapeHtml(wholeCurrencyFormatter.format(roundMoney(ytdObjectiveTotal)))}<small>Actuel ${escapeHtml(wholeCurrencyFormatter.format(roundMoney(ytdActualTotal)))}</small></td>
        <td>${escapeHtml(wholeCurrencyFormatter.format(roundMoney(previousYtdTotal)))}</td>
        <td>${formatAdminDelta(ytdDeltaTotal)}</td>
      </tr>
    `;
  }
}

function resetTarifForm() {
  selectedTarifClient = null;
  if (tarifClientSearch) tarifClientSearch.value = "";
  tarifClientSuggestions?.classList.remove("is-open");
  tarifSendForm.reset();
  tarifSendForm.classList.add("is-hidden");
  tarifSendStatus.textContent = "";
  tarifSendStatus.className = "tarif-send-status";
  sendTarifButton.disabled = false;
  sendTarifButton.textContent = "Envoyer le document";
}

function openTarifForm(tariffId) {
  selectedTariff = (tariffConfig.tariffs || []).find((tariff) => tariff.id === tariffId) || null;
  if (!selectedTariff) return;
  selectedTarifName.textContent = selectedTariff.name;
  tarifSendForm.classList.remove("is-hidden");
  tarifSendStatus.textContent = tariffConfig.endpoint
    ? ""
    : "L’envoi sera disponible après l’autorisation Google de l’adresse expéditrice.";
  if (selectedTarifClient?.email) tarifRecipient.value = selectedTarifClient.email;
  requestAnimationFrame(() => (selectedTarifClient?.email ? tarifRecipient : tarifClientSearch || tarifRecipient).focus());
}

async function sendTarif(event) {
  event.preventDefault();
  const recipient = tarifRecipient.value.trim();
  tarifSendStatus.className = "tarif-send-status";

  if (!tarifRecipient.checkValidity()) {
    tarifSendStatus.textContent = "Saisissez une adresse e-mail valide.";
    tarifSendStatus.classList.add("is-error");
    tarifRecipient.focus();
    return;
  }

  if (isTrainingAccount()) {
    showTrainingStatus(tarifSendStatus, "Mode formation : document validé, aucun e-mail réel envoyé.");
    markTutorialTabDone("tarif");
    tarifRecipient.value = "";
    return;
  }

  if (!tariffConfig.endpoint) {
    tarifSendStatus.textContent = "L’adresse d’envoi doit d’abord être autorisée par Google.";
    tarifSendStatus.classList.add("is-warning");
    return;
  }

  sendTarifButton.disabled = true;
  sendTarifButton.textContent = "Envoi en cours…";
  tarifSendStatus.textContent = "";

  try {
    await postService({ action: "sendTariff", recipient, tariff: selectedTariff?.id || "" });
    tarifSendStatus.textContent = `${selectedTariff.name} envoyé à ${recipient}.`;
    tarifSendStatus.classList.add("is-success");
    recordActivity("Document envoyé", `${selectedTariff.name} envoyé à ${recipient}`);
    tarifRecipient.value = "";
  } catch (error) {
    tarifSendStatus.textContent = "L’envoi n’a pas pu être effectué. Réessayez dans quelques instants.";
    tarifSendStatus.classList.add("is-error");
  } finally {
    sendTarifButton.disabled = false;
    sendTarifButton.textContent = "Envoyer le document";
  }
}

function getTariffDocument(documentId) {
  const tariff = (tariffConfig.tariffs || []).find((item) => item.id === documentId);
  if (tariff) return tariff;
  const documentEntry = tariffConfig.documents?.[documentId];
  if (!documentEntry) return null;
  return {
    id: documentId,
    name: documentEntry.name || documentEntry.title || documentId,
    driveFileId: documentEntry.driveFileId || documentEntry.fileId || "",
    fileId: documentEntry.fileId || documentEntry.driveFileId || "",
    previewUrl: documentEntry.previewUrl || "",
  };
}

function drivePreviewUrl(fileId) {
  return fileId ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview` : "";
}

function extractDriveFileId(url = "") {
  const value = String(url || "");
  const directMatch = value.match(/\/file\/d\/([^/]+)/);
  if (directMatch) return directMatch[1];
  const idMatch = value.match(/[?&]id=([^&]+)/);
  if (idMatch) return idMatch[1];
  return "";
}

function normalizeDrivePreviewUrl(url = "", fileId = "") {
  if (fileId) return drivePreviewUrl(fileId);
  const value = String(url || "").trim();
  if (!value) return "";
  const extractedId = extractDriveFileId(value);
  if (extractedId) return drivePreviewUrl(extractedId);
  if (value.includes("docs.google.com") && value.includes("/edit")) return value.replace(/\/edit.*$/, "/preview");
  return value;
}

function setPreviewFrameUrl(url) {
  if (!promotionPreviewFrame || !url) return;
  currentPreviewExternalUrl = url;
  if (openPromotionExternal) openPromotionExternal.disabled = false;
  promotionPreviewFrame.removeAttribute("srcdoc");
  promotionPreviewFrame.src = url;
}

async function openDocumentPreview(documentId) {
  const documentEntry = getTariffDocument(documentId);
  if (!documentEntry || !promotionModal || !promotionPreviewFrame) return;
  clearPromotionPreviewObjectUrl();
  currentPreviewExternalUrl = "";
  if (openPromotionExternal) openPromotionExternal.disabled = true;
  promotionModalTitle.textContent = documentEntry.name || "Document";
  promotionModal.classList.remove("is-hidden");
  setPromotionPreviewMessage("Chargement de l'aperçu", "Préparation du document depuis Google Drive...");
  const fallbackPreviewUrl = normalizeDrivePreviewUrl(documentEntry.previewUrl, documentEntry.driveFileId || documentEntry.fileId || "");

  if (fallbackPreviewUrl) {
    setPreviewFrameUrl(fallbackPreviewUrl);
    recordActivity("Document consulté", documentEntry.name || documentId);
    return;
  }

  try {
    const result = await postService({
      action: "getDocumentPreview",
      token: currentSessionToken,
      fileId: documentEntry.driveFileId || documentEntry.fileId || "",
      documentId: documentEntry.id || documentId,
      tariff: documentEntry.id || documentId,
    });
    if (result.previewUrl) {
      setPreviewFrameUrl(normalizeDrivePreviewUrl(result.previewUrl));
      recordActivity("Document consulté", documentEntry.name || documentId);
      return;
    }
    const blob = base64ToBlob(result.base64, result.mimeType || "application/pdf");
    promotionPreviewObjectUrl = URL.createObjectURL(blob);
    promotionPreviewFrame.removeAttribute("srcdoc");
    promotionPreviewFrame.src = promotionPreviewObjectUrl;
    recordActivity("Document consulté", documentEntry.name || documentId);
  } catch (error) {
    setPromotionPreviewMessage(
      "Aperçu indisponible",
      error.message || "Impossible d'ouvrir ce document. Vérifiez que le fichier Drive est partagé ou configuré."
    );
  }
}

function getPromotions() {
  return Array.isArray(tariffConfig.promotions) ? tariffConfig.promotions : [];
}

let promotionPreviewObjectUrl = "";

function getPromotionHistory() {
  try {
    return JSON.parse(localStorage.getItem(promotionHistoryStorageKey) || "[]");
  } catch {
    return [];
  }
}

function savePromotionHistory(items) {
  localStorage.setItem(promotionHistoryStorageKey, JSON.stringify(items.slice(0, 200)));
}

function addPromotionHistoryItem(recipient, ids) {
  const promotions = getPromotions().filter((item) => ids.includes(item.id));
  const item = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    recipient,
    clientCode: selectedPromotionClient?.code || "",
    clientName: selectedPromotionClient?.name || "",
    city: selectedPromotionClient?.billingCity || selectedPromotionClient?.deliveryCity || "",
    promotions: promotions.map((promotion) => promotion.name),
  };
  savePromotionHistory([item, ...getPromotionHistory()]);
  renderPromotionHistory();
}

function deletePromotionHistoryItem(id) {
  if (!id) return;
  savePromotionHistory(getPromotionHistory().filter((item) => item.id !== id));
  renderPromotionHistory();
}

function renderPromotionHistory() {
  if (!promotionHistory) return;
  const history = getPromotionHistory()
    .filter((item) => !selectedPromotionClient || item.clientCode === selectedPromotionClient.code || normalize(item.clientName || "") === normalize(selectedPromotionClient.name || ""))
    .slice(0, 6);
  if (!history.length) {
    promotionHistory.innerHTML = `<div class="promotion-history-empty">Aucun envoi promotion enregistré pour ce client.</div>`;
    return;
  }
  promotionHistory.innerHTML = history.map((item) => `
    <article class="promotion-history-item">
      <button class="promotion-history-delete" type="button" data-delete-promotion-history="${escapeHtml(item.id)}" aria-label="Retirer cet historique">&times;</button>
      <strong>${escapeHtml(item.clientName || item.recipient)}</strong>
      <span>${escapeHtml(item.promotions.join(", "))}</span>
      <small>${escapeHtml(new Date(item.date).toLocaleDateString("fr-FR"))} · ${escapeHtml(item.recipient || "")}</small>
    </article>
  `).join("");
}

function selectPromotionClient(client) {
  selectedPromotionClient = client;
  promotionClientSearch.value = `${client.name} · ${client.code}`;
  if (client.email) promotionRecipient.value = client.email;
  if (!client.email && promotionRecipient.value) promotionRecipient.value = "";
  promotionClientSuggestions?.classList.remove("is-open");
  promotionSendStatus.textContent = client.email ? "" : "Client sélectionné : ajoutez l'adresse e-mail avant l'envoi.";
  promotionSendStatus.className = client.email ? "tarif-send-status" : "tarif-send-status is-warning";
  renderPromotionHistory();
}

function getPromotionClientMatches(value = "") {
  const cleanQuery = normalize(value.trim());
  if (!cleanQuery) return [];
  return visibleClients
    .filter((item) => normalize([
      item.code,
      item.name,
      item.billingCity,
      item.deliveryCity,
      item.billingZip,
      item.deliveryZip,
      item.email,
      item.sector,
    ].join(" ")).includes(cleanQuery))
    .slice(0, 8);
}

function renderPromotionClientSuggestions(value = "") {
  if (!promotionClientSuggestions) return;
  const matches = getPromotionClientMatches(value);
  if (!matches.length) {
    promotionClientSuggestions.classList.remove("is-open");
    promotionClientSuggestions.innerHTML = "";
    return;
  }
  promotionClientSuggestions.innerHTML = matches.map((client, index) => `
    <button class="suggestion" type="button" data-promotion-client-index="${index}">
      <strong>${escapeHtml(client.name || "Client")}</strong>
      <span>${escapeHtml([client.code, client.deliveryCity || client.billingCity, client.email || "email a saisir"].filter(Boolean).join(" · "))}</span>
    </button>
  `).join("");
  promotionClientSuggestions.classList.add("is-open");
}

function handlePromotionClientSearch(value, autoSelect = false) {
  const cleanQuery = normalize(value.trim());
  if (!cleanQuery) {
    selectedPromotionClient = null;
    promotionClientSuggestions?.classList.remove("is-open");
    renderPromotionHistory();
    return;
  }
  const matches = getPromotionClientMatches(value);
  if (autoSelect && matches.length) selectPromotionClient(matches[0]);
  else renderPromotionClientSuggestions(value);
}

function selectTarifClient(client) {
  selectedTarifClient = client;
  if (tarifClientSearch) tarifClientSearch.value = `${client.name} · ${client.code}`;
  if (client.email) tarifRecipient.value = client.email;
  if (!client.email && tarifRecipient.value) tarifRecipient.value = "";
  tarifClientSuggestions?.classList.remove("is-open");
  tarifSendStatus.textContent = client.email ? "" : "Client sélectionné : ajoutez l'adresse e-mail avant l'envoi.";
  tarifSendStatus.className = client.email ? "tarif-send-status" : "tarif-send-status is-warning";
}

function getTarifClientMatches(value = "") {
  const cleanQuery = normalize(value.trim());
  if (!cleanQuery) return [];
  return visibleClients
    .filter((item) => normalize([
      item.code,
      item.name,
      item.billingCity,
      item.deliveryCity,
      item.billingZip,
      item.deliveryZip,
      item.email,
      item.sector,
    ].join(" ")).includes(cleanQuery))
    .slice(0, 8);
}

function renderTarifClientSuggestions(value = "") {
  if (!tarifClientSuggestions) return;
  const matches = getTarifClientMatches(value);
  if (!matches.length) {
    tarifClientSuggestions.classList.remove("is-open");
    tarifClientSuggestions.innerHTML = "";
    return;
  }
  tarifClientSuggestions.innerHTML = matches.map((client, index) => `
    <button class="suggestion" type="button" data-tarif-client-index="${index}">
      <strong>${escapeHtml(client.name || "Client")}</strong>
      <span>${escapeHtml([client.code, client.deliveryCity || client.billingCity, client.email || "email a saisir"].filter(Boolean).join(" · "))}</span>
    </button>
  `).join("");
  tarifClientSuggestions.classList.add("is-open");
}

function handleTarifClientSearch(value, autoSelect = false) {
  const cleanQuery = normalize(value.trim());
  if (!cleanQuery) {
    selectedTarifClient = null;
    tarifClientSuggestions?.classList.remove("is-open");
    return;
  }
  const matches = getTarifClientMatches(value);
  if (autoSelect && matches.length) selectTarifClient(matches[0]);
  else renderTarifClientSuggestions(value);
}

function driveThumbnailUrl(fileId) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1000`;
}

function getPromotionThumbnailUrl(promotion) {
  if (!promotion?.driveFileId) return "";
  return promotion.thumbnailUrl || driveThumbnailUrl(promotion.driveFileId);
}

function renderPromotionPreviewThumb(promotion) {
  const thumbnailUrl = getPromotionThumbnailUrl(promotion);
  return `
      <div class="promotion-preview-thumb">
        ${thumbnailUrl ? `<img src="${escapeHtml(thumbnailUrl)}" alt="${escapeHtml(promotion.name)}" loading="lazy" onerror="this.closest('.promotion-preview-thumb').classList.add('is-preview-unavailable')" />` : ""}
        <div class="promotion-preview-fallback">
          <strong>Aperçu indisponible</strong>
          <span>Le plein écran tentera quand même d’ouvrir le document.</span>
        </div>
      </div>`;
}

function clearPromotionPreviewObjectUrl() {
  if (!promotionPreviewObjectUrl) return;
  URL.revokeObjectURL(promotionPreviewObjectUrl);
  promotionPreviewObjectUrl = "";
}

function base64ToBlob(base64, mimeType = "application/pdf") {
  const binary = atob(base64 || "");
  const chunks = [];
  for (let offset = 0; offset < binary.length; offset += 1024) {
    const slice = binary.slice(offset, offset + 1024);
    const bytes = new Uint8Array(slice.length);
    for (let index = 0; index < slice.length; index += 1) {
      bytes[index] = slice.charCodeAt(index);
    }
    chunks.push(bytes);
  }
  return new Blob(chunks, { type: mimeType });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(reader.error || new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(blob);
  });
}

function setPromotionPreviewMessage(title, message) {
  if (!promotionPreviewFrame) return;
  promotionPreviewFrame.removeAttribute("src");
  promotionPreviewFrame.srcdoc = `<!doctype html>
    <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <style>
          body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: Inter, Arial, sans-serif; color: #171717; background: #f5f6f8; }
          .box { max-width: 520px; padding: 32px; border: 1px solid #e5e7eb; border-radius: 18px; background: #fff; text-align: center; box-shadow: 0 18px 45px rgba(15, 23, 42, .10); }
          h1 { margin: 0 0 10px; font-size: 22px; }
          p { margin: 0; color: #5f6b7a; line-height: 1.5; }
        </style>
      </head>
      <body>
        <div class="box">
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(message)}</p>
        </div>
      </body>
    </html>`;
}

function renderPromotions() {
  const promotions = getPromotions();
  promotionSendStatus.textContent = "";
  promotionSendStatus.className = "tarif-send-status";
  if (!promotions.length) {
    promotionGrid.innerHTML = `
      <div class="promotion-empty">
        <strong>Aucune promotion configurée pour le moment.</strong>
        <span>Ajoute les documents dans le Drive : ils apparaîtront automatiquement ici après actualisation.</span>
      </div>`;
    return;
  }

  promotionGrid.innerHTML = promotions.map((promotion) => `
    <article class="promotion-card">
      <label class="promotion-check">
        <input type="checkbox" value="${escapeHtml(promotion.id)}" />
        <span>Sélectionner</span>
      </label>
      ${renderPromotionPreviewThumb(promotion)}
      <div class="tarif-card-copy">
        <span>Promotions</span>
        <h3>${escapeHtml(promotion.name)}</h3>
        <p>${escapeHtml(promotion.description || "Document promotionnel prêt à présenter ou envoyer.")}</p>
      </div>
      <div class="promotion-card-actions">
        <button class="ghost-button compact" type="button" data-preview-promotion="${escapeHtml(promotion.id)}">Aperçu plein écran</button>
        <button class="primary-button compact" type="button" data-send-promotion="${escapeHtml(promotion.id)}">Envoyer</button>
      </div>
    </article>`).join("");
}

function selectedPromotionIds(forcedId = "") {
  if (forcedId) return [forcedId];
  return [...promotionGrid.querySelectorAll(".promotion-check input:checked")].map((input) => input.value);
}

async function openPromotionPreview(promotionId) {
  const promotion = getPromotions().find((item) => item.id === promotionId);
  if (!promotion) return;
  clearPromotionPreviewObjectUrl();
  currentPreviewExternalUrl = "";
  if (openPromotionExternal) openPromotionExternal.disabled = true;
  promotionModalTitle.textContent = promotion.name;
  promotionModal.classList.remove("is-hidden");
  setPromotionPreviewMessage("Chargement de l’aperçu", "Préparation du document depuis Google Drive...");
  const fallbackPreviewUrl = normalizeDrivePreviewUrl(promotion.previewUrl, promotion.driveFileId || promotion.fileId || "");
  if (fallbackPreviewUrl) {
    setPreviewFrameUrl(fallbackPreviewUrl);
    recordActivity("Promotion consultée", promotion.name);
  }
  try {
    const result = await postService({
      action: "getPromotionPreview",
      fileId: promotion.driveFileId || promotion.fileId || "",
      documentId: promotion.id || "",
    });
    if (result.previewUrl) {
      setPreviewFrameUrl(normalizeDrivePreviewUrl(result.previewUrl));
      recordActivity("Promotion consultée", promotion.name);
      return;
    }
    const blob = base64ToBlob(result.base64, result.mimeType || "application/pdf");
    promotionPreviewObjectUrl = URL.createObjectURL(blob);
    promotionPreviewFrame.removeAttribute("srcdoc");
    promotionPreviewFrame.src = promotionPreviewObjectUrl;
    recordActivity("Promotion consultée", promotion.name);
  } catch (error) {
    if (fallbackPreviewUrl) return;
    setPromotionPreviewMessage(
      "Aperçu indisponible",
      error.message || "Impossible d’ouvrir ce document. Le format PDF reste le plus fiable pour les promotions client."
    );
  }
}

function closePromotionPreview() {
  promotionModal.classList.add("is-hidden");
  promotionPreviewFrame.removeAttribute("srcdoc");
  promotionPreviewFrame.src = "";
  currentPreviewExternalUrl = "";
  if (openPromotionExternal) openPromotionExternal.disabled = true;
  clearPromotionPreviewObjectUrl();
}

function openCurrentPreviewExternal() {
  if (!currentPreviewExternalUrl) return;
  window.open(currentPreviewExternalUrl, "_blank", "noopener,noreferrer");
}

async function sendPromotions(forcedId = "") {
  promotionSendStatus.className = "tarif-send-status";
  const recipient = promotionRecipient.value.trim();
  const ids = selectedPromotionIds(forcedId);
  if (!promotionRecipient.checkValidity() || !recipient) {
    promotionSendStatus.textContent = "Saisissez une adresse e-mail valide.";
    promotionSendStatus.classList.add("is-error");
    promotionRecipient.focus();
    return;
  }
  if (!ids.length) {
    promotionSendStatus.textContent = "Sélectionnez au moins une promotion.";
    promotionSendStatus.classList.add("is-error");
    return;
  }

  if (isTrainingAccount()) {
    showTrainingStatus(promotionSendStatus, `${ids.length} promotion${ids.length > 1 ? "s" : ""} validée${ids.length > 1 ? "s" : ""} en mode formation. Aucun e-mail réel envoyé.`);
    addPromotionHistoryItem(recipient, ids);
    markTutorialTabDone("promotion");
    promotionGrid.querySelectorAll(".promotion-check input:checked").forEach((input) => { input.checked = false; });
    return;
  }

  sendSelectedPromotions.disabled = true;
  promotionSendStatus.textContent = "Envoi en cours…";
  try {
    await postService({ action: "sendDocuments", recipient, documents: ids.join(",") });
    const names = getPromotions().filter((item) => ids.includes(item.id)).map((item) => item.name).join(", ");
    promotionSendStatus.textContent = `${ids.length} promotion${ids.length > 1 ? "s" : ""} envoyée${ids.length > 1 ? "s" : ""} à ${recipient}.`;
    promotionSendStatus.classList.add("is-success");
    recordActivity("Promotion envoyée", `${names} envoyé à ${recipient}`);
    addPromotionHistoryItem(recipient, ids);
    promotionGrid.querySelectorAll(".promotion-check input:checked").forEach((input) => { input.checked = false; });
  } catch (error) {
    promotionSendStatus.textContent = error.message || "L’envoi n’a pas pu être effectué. Vérifiez que les promotions sont bien activées côté Drive.";
    promotionSendStatus.classList.add("is-error");
  } finally {
    sendSelectedPromotions.disabled = false;
  }
}

function getVisiblePrenetClients() {
  if (!currentUser) return [];
  const allowedCodes = new Set(visibleClients.map((client) => normalize(client.code)));
  const allowedSectors = new Set((currentUser.sectors || [currentUser.sector]).map(normalize));
  return prenetClients.filter((client) => {
    const sameSector = allowedSectors.has(normalize(client.sector || ""));
    const allowedClient = !client.code || allowedCodes.has(normalize(client.code));
    return sameSector && allowedClient;
  });
}

function renderPrenetEmpty() {
  selectedPrenetClient = null;
  prenetClientSearch.value = "";
  prenetClientSuggestions.innerHTML = "";
  prenetClientSuggestions.classList.remove("is-open");
  prenetSector.textContent = currentUser?.sectors?.join(" + ") || currentUser?.sector || "Secteur";
  resetPrenetSendForm();
  prenetResult.innerHTML = `
    <div class="prenet-empty">
      <strong>Sélectionnez un client</strong>
      <span>Ses nouveaux prix nets apparaîtront ici, classés par référence.</span>
    </div>`;
}

function renderPrenetSuggestions(query) {
  const cleanQuery = normalize(query.trim());
  prenetClientSuggestions.innerHTML = "";
  if (!cleanQuery) {
    renderPrenetEmpty();
    prenetClientSuggestions.classList.remove("is-open");
    return;
  }

  const matches = getVisiblePrenetClients()
    .filter((client) => normalize(`${client.code || ""} ${client.name || ""}`).includes(cleanQuery))
    .slice(0, 12);

  if (!matches.length) {
    prenetClientSuggestions.innerHTML = '<div class="suggestion-empty">Aucun client avec des prix nets dans votre secteur.</div>';
    prenetClientSuggestions.classList.add("is-open");
    return;
  }

  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `<strong>${escapeHtml(client.name || "Client")}</strong><span>${escapeHtml(client.code || "")}</span>`;
    button.addEventListener("click", () => selectPrenetClient(client));
    prenetClientSuggestions.appendChild(button);
  });
  prenetClientSuggestions.classList.add("is-open");
}

function renderPrenetTable(title, entries, statusClass) {
  if (!entries.length) return "";
  return `
    <section class="prenet-group">
      <div class="prenet-group-heading">
        <h3>${escapeHtml(title)}</h3>
        <span class="prenet-count">${entries.length} référence${entries.length > 1 ? "s" : ""}</span>
      </div>
      <div class="prenet-table-wrap">
        <table class="prenet-table">
          <thead><tr><th>Référence</th><th>Quantité</th><th>Prix net</th><th>Statut</th></tr></thead>
          <tbody>${entries.map((entry) => `
            <tr>
              <td><strong>${escapeHtml(entry.ref || "-")}</strong>${entry.designation ? `<small>${escapeHtml(entry.designation)}</small>` : ""}</td>
              <td>${formatNumber(entry.quantity)}</td>
              <td><strong>${escapeHtml(formatter.format(Number(entry.price) || 0))}</strong></td>
              <td><span class="prenet-badge ${statusClass}">${escapeHtml(entry.status || title)}</span></td>
            </tr>`).join("")}</tbody>
        </table>
      </div>
    </section>`;
}

function getPrenetNewEntries(client) {
  const entries = Array.isArray(client?.entries) ? [...client.entries] : [];
  entries.sort((a, b) => (a.ref || "").localeCompare(b.ref || "", "fr", { numeric: true }));
  return entries.filter((entry) => !normalize(entry.status || "").startsWith("ancien"));
}

function filterPrenetEntries(entries, query) {
  const cleanQuery = normalize(query || "");
  if (!cleanQuery) return entries;
  return entries.filter((entry) => normalize([
    entry.ref,
    entry.designation,
    entry.quantity,
    entry.price,
    entry.status,
  ].join(" ")).includes(cleanQuery));
}

function getPrenetEntryQuantity(entry) {
  return parseAmount(entry?.quantity ?? entry?.qty ?? entry?.quantite ?? entry?.minQuantity ?? entry?.minimumQuantity);
}

function findPrenetClientForOrder(client) {
  if (!client) return null;
  const clientCode = normalize(client.code || client.clientCode || "");
  const clientName = normalize(client.name || client.clientName || "");
  const clientSector = normalizeStatsSector(client.sector || "");

  if (clientCode) {
    const byCode = prenetClients.find((item) => normalize(item.code || item.clientCode || "") === clientCode);
    if (byCode) return byCode;
  }

  if (clientName) {
    const sameName = prenetClients.filter((item) => normalize(item.name || item.clientName || "") === clientName);
    if (sameName.length === 1) return sameName[0];
    if (clientSector) {
      const sameSector = sameName.find((item) => normalizeStatsSector(item.sector || "") === clientSector);
      if (sameSector) return sameSector;
    }
  }

  return null;
}

function findPrenetEntryForProduct(client, product, orderedQuantity = 0) {
  if (!client || !product) return null;
  const prenetClient = findPrenetClientForOrder(client);
  const entries = getPrenetNewEntries(prenetClient);
  if (!entries.length) return null;
  const productRef = normalize(product.ref || "");
  const productGencod = normalize(product.gencod || "");
  const matchingEntries = entries.filter((entry) => {
    const entryRef = normalize(entry.ref || entry.reference || "");
    const entryGencod = normalize(entry.gencod || entry.genCode || "");
    return (productRef && entryRef === productRef) || (productGencod && entryGencod === productGencod);
  });
  if (!matchingEntries.length) return null;

  const quantity = Math.max(Number(orderedQuantity) || 0, 0);
  if (!quantity) {
    return matchingEntries
      .sort((a, b) => getPrenetEntryQuantity(a) - getPrenetEntryQuantity(b))[0] || null;
  }

  return matchingEntries
    .filter((entry) => {
      const minQuantity = getPrenetEntryQuantity(entry);
      return minQuantity > 0 && quantity >= minQuantity;
    })
    .sort((a, b) => getPrenetEntryQuantity(b) - getPrenetEntryQuantity(a))[0] || null;
}

function getOrderUnitPrice(product, quantity = 0, client = selectedClient) {
  if (!product) return 0;
  const prenetEntry = findPrenetEntryForProduct(client, product, quantity);
  const prenetPrice = parseAmount(prenetEntry?.price ?? prenetEntry?.netPrice ?? prenetEntry?.prixNet ?? prenetEntry?.prix);
  return prenetPrice > 0 ? prenetPrice : Number(product.price) || 0;
}

function getPrenetClientEmail(client) {
  if (!client) return "";
  if (client.email || client.mail) return client.email || client.mail;
  const clientCode = normalize(client.code || client.clientCode || "");
  const clientName = normalize(client.name || client.clientName || "");
  const match = allClients.find((item) => {
    if (clientCode && normalize(item.code || item.clientCode || "") === clientCode) return true;
    return clientName && normalize(item.name || item.clientName || "") === clientName;
  });
  return match?.email || "";
}

function resetPrenetSendForm() {
  if (!prenetSendForm) return;
  prenetSendForm.classList.add("is-hidden");
  if (prenetRecipient) prenetRecipient.value = "";
  if (prenetSendStatus) {
    prenetSendStatus.textContent = "";
    prenetSendStatus.className = "tarif-send-status";
  }
  if (sendPrenetPrices) sendPrenetPrices.disabled = false;
  if (previewPrenetPrices) previewPrenetPrices.disabled = false;
}

async function previewCommercialPrenetPrices() {
  if (!selectedPrenetClient) {
    if (prenetSendStatus) {
      prenetSendStatus.textContent = "Sélectionnez d'abord un client.";
      prenetSendStatus.className = "tarif-send-status is-error";
    }
    return;
  }
  const rows = getCommercialPrenetRows(selectedPrenetClient);
  if (!rows.length) {
    if (prenetSendStatus) {
      prenetSendStatus.textContent = "Aucun prix net à prévisualiser.";
      prenetSendStatus.className = "tarif-send-status is-error";
    }
    return;
  }
  const commercial = getAdminCommercialForPrenetClient(selectedPrenetClient) || currentUser || {};
  if (previewPrenetPrices) previewPrenetPrices.disabled = true;
  if (prenetSendStatus) {
    prenetSendStatus.dataset.keepMessage = "1";
    prenetSendStatus.textContent = "Préparation de l'aperçu...";
    prenetSendStatus.className = "tarif-send-status";
  }
  // Ouvrir l'onglet immédiatement, de façon synchrone avec le clic, pour éviter que le
  // navigateur ne bloque le window.open() une fois la réponse serveur arrivée (après un await).
  const previewWindow = window.open("", "_blank");
  try {
    const result = await postService({
      action: "buildAdminPrenetPricesPdf",
      client: JSON.stringify({
        name: selectedPrenetClient.name || "",
        code: selectedPrenetClient.code || "",
        sector: normalizeStatsSector(selectedPrenetClient.sector || "") || selectedPrenetClient.sector || "",
        commercial: commercial.name || currentUser?.name || "",
        address: formatAdminPrenetClientAddress(selectedPrenetClient),
      }),
      rows: JSON.stringify(rows),
    });
    if (!result.data) throw new Error("Aperçu indisponible.");
    previewBase64File(result.data, result.mimeType || "application/pdf", previewWindow);
    if (prenetSendStatus) prenetSendStatus.textContent = "Aperçu généré.";
  } catch (error) {
    previewWindow?.close();
    if (prenetSendStatus) {
      prenetSendStatus.textContent = error.message || "Aperçu impossible.";
      prenetSendStatus.className = "tarif-send-status is-error";
    }
  } finally {
    if (previewPrenetPrices) previewPrenetPrices.disabled = false;
    if (prenetSendStatus) delete prenetSendStatus.dataset.keepMessage;
  }
}

function showPrenetSendForm(client) {
  if (!prenetSendForm) return;
  const email = getPrenetClientEmail(client);
  prenetSendForm.classList.remove("is-hidden");
  if (prenetRecipient) prenetRecipient.value = email;
  if (prenetSendStatus) {
    prenetSendStatus.textContent = email ? "" : "Ajoutez l'adresse e-mail du client avant l'envoi.";
    prenetSendStatus.className = email ? "tarif-send-status" : "tarif-send-status is-warning";
  }
}

function getCommercialPrenetRows(client) {
  if (!client) return [];
  const commercial = getAdminCommercialForPrenetClient(client) || currentUser || {};
  return getPrenetNewEntries(client).map((entry) => ({
    commercial: commercial.name || currentUser?.name || "",
    sector: normalizeStatsSector(client.sector || "") || client.sector || currentUser?.sector || "-",
    clientName: client.name || "Client",
    clientCode: client.code || "",
    clientAddress: formatAdminPrenetClientAddress(client),
    ref: entry.ref || "",
    designation: entry.designation || "",
    quantity: entry.quantity,
    price: parseAmount(entry.price),
  })).sort((a, b) => a.ref.localeCompare(b.ref, "fr", { numeric: true }));
}

async function sendCommercialPrenetPrices(event) {
  event?.preventDefault();
  const recipient = String(prenetRecipient?.value || "").trim().toLowerCase();
  const rows = getCommercialPrenetRows(selectedPrenetClient);
  if (!selectedPrenetClient) {
    if (prenetSendStatus) prenetSendStatus.textContent = "Sélectionnez d'abord un client.";
    return;
  }
  if (!rows.length) {
    if (prenetSendStatus) prenetSendStatus.textContent = "Aucun prix net à envoyer.";
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    if (prenetSendStatus) {
      prenetSendStatus.textContent = "Adresse e-mail invalide.";
      prenetSendStatus.className = "tarif-send-status is-error";
    }
    prenetRecipient?.focus();
    return;
  }
  const commercial = getAdminCommercialForPrenetClient(selectedPrenetClient) || currentUser || {};
  if (sendPrenetPrices) sendPrenetPrices.disabled = true;
  if (prenetSendStatus) {
    prenetSendStatus.textContent = "Envoi du PDF en cours...";
    prenetSendStatus.className = "tarif-send-status";
  }
  try {
    const result = await postService({
      action: "sendAdminPrenetPrices",
      recipient,
      client: JSON.stringify({
        name: selectedPrenetClient.name || "",
        code: selectedPrenetClient.code || "",
        sector: normalizeStatsSector(selectedPrenetClient.sector || "") || selectedPrenetClient.sector || "",
        commercial: commercial.name || currentUser?.name || "",
        address: formatAdminPrenetClientAddress(selectedPrenetClient),
      }),
      rows: JSON.stringify(rows),
    });
    if (prenetSendStatus) {
      prenetSendStatus.textContent = `✓ E-mail envoyé à ${recipient}`;
      prenetSendStatus.classList.add("is-success");
    }
    recordActivity("Prix nets envoyés", `${selectedPrenetClient.name || "Client"} - ${rows.length} référence(s) à ${recipient}`);
  } catch (error) {
    if (prenetSendStatus) {
      prenetSendStatus.textContent = error.message || "Envoi impossible.";
      prenetSendStatus.classList.add("is-error");
    }
  } finally {
    if (sendPrenetPrices) sendPrenetPrices.disabled = false;
  }
}

function renderPrenetReferenceResults(client, query = "") {
  const allEntries = getPrenetNewEntries(client);
  const visibleEntries = filterPrenetEntries(allEntries, query);
  if (!allEntries.length) {
    return '<div class="prenet-empty"><strong>Aucun prix net</strong><span>Aucune ligne disponible pour ce client.</span></div>';
  }
  if (!visibleEntries.length) {
    return '<div class="prenet-empty"><strong>Aucune référence trouvée</strong><span>Essayez une autre référence ou une partie du nom produit.</span></div>';
  }
  return renderPrenetTable("Nouveaux prix nets", visibleEntries, "is-new");
}

function selectPrenetClient(client) {
  selectedPrenetClient = client;
  markTutorialTabDone("prenet");
  prenetClientSearch.value = `${client.name || ""}${client.code ? ` · ${client.code}` : ""}`;
  prenetClientSuggestions.classList.remove("is-open");
  const newEntries = getPrenetNewEntries(client);
  const clientAddress = formatAdminPrenetClientAddress(client);
  showPrenetSendForm(client);
  recordActivity("Prix nets consultés", `${client.name || "Client"}${client.code ? ` (${client.code})` : ""} - ${newEntries.length} référence(s)`);

  prenetResult.innerHTML = `
    <header class="prenet-client-header">
      <div class="prenet-client-identity">
        <p class="step">${escapeHtml(client.code || currentUser.sector)}</p>
        <h2>${escapeHtml(client.name || "Client")}</h2>
        <p class="prenet-client-address">${escapeHtml([
          normalizeStatsSector(client.sector || "") || client.sector || currentUser.sector || "",
          clientAddress || "Adresse non renseignée",
        ].filter(Boolean).join(" · "))}</p>
      </div>
      <div class="prenet-update"><span>Mise à jour</span><strong>${escapeHtml(prenetDataMeta.updatedAt || "-")}</strong></div>
    </header>
    <div class="prenet-reference-search">
      <label for="prenetReferenceSearch">Rechercher une référence</label>
      <input id="prenetReferenceSearch" type="search" autocomplete="off" placeholder="Tapez une référence ou un nom produit…" />
    </div>
    <div id="prenetReferenceResults">
      ${renderPrenetReferenceResults(client)}
    </div>`;
}

function setupAdminPrenetFilters() {
  if (!adminPrenetCommercialFilter) return;
  const currentValue = adminPrenetCommercialFilter.value || "all";
  adminPrenetCommercialFilter.innerHTML = `
    <option value="all">Tous les commerciaux</option>
    ${adminCommercials.map((commercial) => `<option value="${escapeHtml(commercial.id)}">${escapeHtml(commercial.name)}</option>`).join("")}
  `;
  adminPrenetCommercialFilter.value = adminCommercials.some((item) => item.id === currentValue) ? currentValue : "all";
}

function getAdminCommercialForPrenetClient(client) {
  const clientSector = normalizeStatsSector(client?.sector || "");
  if (!clientSector) return null;
  return adminCommercials.find((commercial) => {
    const sectors = commercial.revenueSectors || commercial.sectors || [];
    return sectors.some((sector) => normalizeStatsSector(sector) === clientSector);
  }) || null;
}

function findClientAddressSource(client) {
  if (!client) return null;
  const clientCode = normalize(client.code || client.clientCode || "");
  const clientName = normalize(client.name || client.clientName || "");
  const clientSector = normalizeStatsSector(client.sector || "");
  if (clientCode) {
    const byCode = allClients.find((item) => normalize(item.code || item.clientCode || "") === clientCode);
    if (byCode) return byCode;
  }
  if (clientName) {
    const sameName = allClients.filter((item) => normalize(item.name || item.clientName || "") === clientName);
    if (sameName.length === 1) return sameName[0];
    if (clientSector) {
      const sameSector = sameName.find((item) => normalizeStatsSector(item.sector || "") === clientSector);
      if (sameSector) return sameSector;
    }
  }
  return null;
}

function formatAdminPrenetClientAddress(client) {
  const source = findClientAddressSource(client) || client || {};
  const address = source.deliveryAddress || source.billingAddress || source.address || client?.deliveryAddress || client?.billingAddress || client?.address || "";
  const zip = source.deliveryZip || source.billingZip || source.zip || client?.deliveryZip || client?.billingZip || client?.zip || "";
  const city = source.deliveryCity || source.billingCity || source.city || client?.deliveryCity || client?.billingCity || client?.city || "";
  return [address, [zip, city].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
}

function getAdminPrenetSelectableClients() {
  const selectedCommercialId = adminPrenetCommercialFilter?.value || "all";
  const cleanQuery = normalize(adminPrenetSearch?.value || "");
  const clients = prenetClients.filter((client) => {
    const commercial = getAdminCommercialForPrenetClient(client);
    if (selectedCommercialId !== "all" && commercial?.id !== selectedCommercialId) return false;
    if (!cleanQuery) return false;
    const address = formatAdminPrenetClientAddress(client);
    const haystack = normalize([
      commercial?.name || "",
      client.name || "",
      client.code || "",
      client.sector || "",
      address,
    ].join(" "));
    return haystack.includes(cleanQuery);
  });

  clients.sort((a, b) => {
    const commercialA = getAdminCommercialForPrenetClient(a)?.name || "";
    const commercialB = getAdminCommercialForPrenetClient(b)?.name || "";
    const commercialCompare = commercialA.localeCompare(commercialB, "fr", { numeric: true });
    if (commercialCompare) return commercialCompare;
    const nameCompare = (a.name || "").localeCompare(b.name || "", "fr", { numeric: true });
    if (nameCompare) return nameCompare;
    return (a.code || "").localeCompare(b.code || "", "fr", { numeric: true });
  });

  return clients.slice(0, 12);
}

function renderAdminPrenetSuggestions() {
  if (!adminPrenetSuggestions) return;
  const query = (adminPrenetSearch?.value || "").trim();
  if (!query) {
    adminPrenetSuggestions.classList.remove("is-open");
    adminPrenetSuggestions.innerHTML = "";
    return;
  }
  const clients = getAdminPrenetSelectableClients();
  if (!clients.length) {
    // Pas de client correspondant : on ferme simplement la liste de suggestions plutot que
    // d'afficher un message "Aucun client trouve" qui donne l'impression que la recherche a echoue,
    // alors que le tableau ci-dessous peut deja afficher des lignes trouvees par reference/prix net.
    adminPrenetSuggestions.classList.remove("is-open");
    adminPrenetSuggestions.innerHTML = "";
    return;
  }
  adminPrenetSuggestions.innerHTML = clients.map((client, index) => {
    const commercial = getAdminCommercialForPrenetClient(client);
    const address = formatAdminPrenetClientAddress(client);
    const label = [client.code, normalizeStatsSector(client.sector || "") || client.sector].filter(Boolean).join(" · ");
    return `
      <button type="button" data-admin-prenet-index="${index}">
        <strong>${escapeHtml(client.name || "Client")}</strong>
        <span>${escapeHtml([commercial?.name || "Non attribué", label, address].filter(Boolean).join(" · "))}</span>
      </button>`;
  }).join("");
  adminPrenetSuggestions.classList.add("is-open");
}

function renderAdminPrenetSelectedClient() {
  if (!adminPrenetSelected) return;
  if (!selectedAdminPrenetClient) {
    adminPrenetSelected.classList.add("is-hidden");
    if (adminPrenetSelectedName) adminPrenetSelectedName.textContent = "-";
    if (adminPrenetSelectedMeta) adminPrenetSelectedMeta.textContent = "Choisissez un client pour afficher ses prix nets.";
    return;
  }
  const client = selectedAdminPrenetClient;
  const commercial = getAdminCommercialForPrenetClient(client);
  const address = formatAdminPrenetClientAddress(client);
  const entries = getPrenetNewEntries(client);
  if (adminPrenetSelectedName) adminPrenetSelectedName.textContent = client.name || "Client";
  if (adminPrenetSelectedMeta) {
    adminPrenetSelectedMeta.textContent = [
      client.code || "",
      commercial?.name || "Commercial non attribué",
      normalizeStatsSector(client.sector || "") || client.sector || "",
      address || "Adresse non renseignée",
      `${entries.length} prix net${entries.length > 1 ? "s" : ""}`,
    ].filter(Boolean).join(" · ");
  }
  adminPrenetSelected.classList.remove("is-hidden");
}

function getAdminPrenetClientEntries() {
  if (!selectedAdminPrenetClient) return [];
  return getPrenetNewEntries(selectedAdminPrenetClient);
}

function getAdminPrenetReferenceMatches(query = "") {
  const cleanQuery = normalize(query);
  const selectedKeys = new Set(selectedAdminPrenetRefs.map((ref) => normalize(ref)));
  return getAdminPrenetClientEntries()
    .filter((entry) => {
      const ref = String(entry.ref || "").trim();
      if (!ref || selectedKeys.has(normalize(ref))) return false;
      if (!cleanQuery) return false;
      return normalize([entry.ref, entry.designation].join(" ")).includes(cleanQuery);
    })
    .sort((a, b) => String(a.ref || "").localeCompare(String(b.ref || ""), "fr", { numeric: true }))
    .slice(0, 10);
}

function renderAdminPrenetReferenceSuggestions() {
  if (!adminPrenetReferenceSuggestions) return;
  const query = (adminPrenetReferenceInput?.value || "").trim();
  if (!selectedAdminPrenetClient || !query) {
    adminPrenetReferenceSuggestions.classList.remove("is-open");
    adminPrenetReferenceSuggestions.innerHTML = "";
    return;
  }
  const matches = getAdminPrenetReferenceMatches(query);
  if (!matches.length) {
    adminPrenetReferenceSuggestions.innerHTML = '<div class="suggestion-empty">Aucune reference trouvee pour ce client.</div>';
    adminPrenetReferenceSuggestions.classList.add("is-open");
    return;
  }
  adminPrenetReferenceSuggestions.innerHTML = matches.map((entry, index) => `
    <button type="button" data-admin-prenet-ref-index="${index}">
      <strong>${escapeHtml(entry.ref || "Reference")}</strong>
      <span>${escapeHtml(entry.designation || "Designation non renseignee")} · Qte ${escapeHtml(formatNumber(entry.quantity))} · ${escapeHtml(formatter.format(Number(entry.price) || 0))}</span>
    </button>
  `).join("");
  adminPrenetReferenceSuggestions.classList.add("is-open");
}

function renderAdminPrenetReferenceChips() {
  if (!adminPrenetReferenceChips) return;
  if (!selectedAdminPrenetRefs.length) {
    adminPrenetReferenceChips.innerHTML = '<span class="admin-prenet-chip is-empty">Toutes les references du client</span>';
    return;
  }
  adminPrenetReferenceChips.innerHTML = selectedAdminPrenetRefs.map((ref) => `
    <button type="button" class="admin-prenet-chip" data-admin-prenet-remove-ref="${escapeHtml(ref)}">
      ${escapeHtml(ref)}
      <span aria-hidden="true">×</span>
    </button>
  `).join("");
}

function addAdminPrenetReference(ref) {
  const cleanRef = String(ref || "").trim();
  if (!cleanRef) return false;
  if (selectedAdminPrenetRefs.some((item) => normalize(item) === normalize(cleanRef))) return false;
  selectedAdminPrenetRefs.push(cleanRef);
  selectedAdminPrenetRefs.sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  if (adminPrenetReferenceInput) adminPrenetReferenceInput.value = "";
  adminPrenetReferenceSuggestions?.classList.remove("is-open");
  renderAdminPrenets();
  return true;
}

function addAdminPrenetReferencesFromInput() {
  if (!selectedAdminPrenetClient) return;
  const raw = String(adminPrenetReferenceInput?.value || "").trim();
  if (!raw) return;
  const entries = getAdminPrenetClientEntries();
  const tokens = raw.split(/[,\s;]+/).map((token) => token.trim()).filter(Boolean);
  const values = tokens.length > 1 ? tokens : [raw];
  let added = 0;
  values.forEach((value) => {
    const cleanValue = normalize(value);
    const exact = entries.find((entry) => normalize(entry.ref || "") === cleanValue);
    const partial = exact || entries.find((entry) => normalize([entry.ref, entry.designation].join(" ")).includes(cleanValue));
    if (partial?.ref && addAdminPrenetReference(partial.ref)) added += 1;
  });
  if (!added) renderAdminPrenetReferenceSuggestions();
}

function removeAdminPrenetReference(ref) {
  selectedAdminPrenetRefs = selectedAdminPrenetRefs.filter((item) => normalize(item) !== normalize(ref));
  renderAdminPrenets();
}

function selectAdminPrenetClient(client) {
  selectedAdminPrenetClient = client;
  selectedAdminPrenetRefs = [];
  if (adminPrenetSearch) adminPrenetSearch.value = client?.name || "";
  adminPrenetSuggestions?.classList.remove("is-open");
  if (adminPrenetReferenceInput) adminPrenetReferenceInput.value = "";
  adminPrenetReferenceSuggestions?.classList.remove("is-open");
  renderAdminPrenets();
}

function buildAdminPrenetRowsForClient(client, refKeys) {
  const rows = [];
  const commercial = getAdminCommercialForPrenetClient(client);
  const entries = getPrenetNewEntries(client);
  entries.forEach((entry) => {
    if (refKeys && refKeys.size && !refKeys.has(normalize(entry.ref || ""))) return;
    rows.push({
      commercial: commercial?.name || "Non attribué",
      sector: normalizeStatsSector(client.sector || "") || client.sector || "-",
      clientName: client.name || "Client",
      clientCode: client.code || "",
      clientAddress: formatAdminPrenetClientAddress(client),
      ref: entry.ref || "",
      designation: entry.designation || "",
      quantity: entry.quantity,
      price: Number(entry.price) || 0,
    });
  });
  return rows;
}

function getAdminPrenetRows() {
  let rows = [];
  if (selectedAdminPrenetClient) {
    // Vue detaillee d'un seul client (choisi via la recherche), utilisee pour le PDF/e-mail cible.
    const selectedRefKeys = new Set(selectedAdminPrenetRefs.map((ref) => normalize(ref)));
    rows = buildAdminPrenetRowsForClient(selectedAdminPrenetClient, selectedRefKeys);
  } else {
    // Vue par defaut : tous les prix nets de tous les clients de la societe (filtrable par commercial/recherche).
    const selectedCommercialId = adminPrenetCommercialFilter?.value || "all";
    const cleanQuery = normalize(adminPrenetSearch?.value || "");
    prenetClients.forEach((client) => {
      const commercial = getAdminCommercialForPrenetClient(client);
      if (selectedCommercialId !== "all" && commercial?.id !== selectedCommercialId) return;
      const clientRows = buildAdminPrenetRowsForClient(client, null);
      if (!cleanQuery) {
        rows.push(...clientRows);
        return;
      }
      const address = formatAdminPrenetClientAddress(client);
      const clientHaystack = normalize([commercial?.name || "", client.name || "", client.code || "", client.sector || "", address].join(" "));
      if (clientHaystack.includes(cleanQuery)) {
        rows.push(...clientRows);
        return;
      }
      // Le client lui-meme ne correspond pas : on cherche quand meme au niveau des lignes
      // (reference, designation, ou prix net) pour permettre une recherche directe par prix.
      rows.push(...clientRows.filter((row) => {
        const priceComma = String(row.price).replace(".", ",");
        const priceDot = String(row.price);
        const rowHaystack = normalize([row.ref || "", row.designation || "", priceComma, priceDot].join(" "));
        return rowHaystack.includes(cleanQuery);
      }));
    });
  }

  if (adminPrenetSortField === "quantity" || adminPrenetSortField === "price") {
    const direction = adminPrenetSortDirection === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      const diff = (Number(a[adminPrenetSortField]) || 0) - (Number(b[adminPrenetSortField]) || 0);
      if (diff) return diff * direction;
      // A egalite, on garde un tri secondaire stable par client puis reference.
      const clientCompare = a.clientName.localeCompare(b.clientName, "fr", { numeric: true });
      if (clientCompare) return clientCompare;
      return a.ref.localeCompare(b.ref, "fr", { numeric: true });
    });
  } else {
    rows.sort((a, b) => {
      const commercialCompare = a.commercial.localeCompare(b.commercial, "fr", { numeric: true });
      if (commercialCompare) return commercialCompare;
      const clientCompare = a.clientName.localeCompare(b.clientName, "fr", { numeric: true });
      if (clientCompare) return clientCompare;
      return a.ref.localeCompare(b.ref, "fr", { numeric: true });
    });
  }
  return rows;
}

function setAdminPrenetSort(field) {
  if (adminPrenetSortField === field) {
    adminPrenetSortDirection = adminPrenetSortDirection === "asc" ? "desc" : "asc";
  } else {
    adminPrenetSortField = field;
    adminPrenetSortDirection = "asc";
  }
  renderAdminPrenets();
}

function renderAdminPrenetSortIcons() {
  document.querySelectorAll("[data-admin-prenet-sort-icon]").forEach((icon) => {
    const field = icon.dataset.adminPrenetSortIcon;
    icon.classList.remove("is-asc", "is-desc");
    if (adminPrenetSortField === field) icon.classList.add(adminPrenetSortDirection === "desc" ? "is-desc" : "is-asc");
  });
}

function renderAdminPrenets() {
  if (!adminPrenetBody) return;
  setupAdminPrenetFilters();
  renderAdminPrenetSelectedClient();
  renderAdminPrenetReferenceChips();
  renderAdminPrenetReferenceSuggestions();
  if (adminPrenetSendStatus && !adminPrenetSendStatus.dataset.keepMessage) setAdminPrenetStatus("", "");
  renderAdminPrenetSortIcons();
  const rows = getAdminPrenetRows();
  if (adminPrenetCount) adminPrenetCount.textContent = `${formatNumber(rows.length)} ligne${rows.length > 1 ? "s" : ""}`;
  if (!rows.length) {
    const message = !prenetClients.length
      ? "Prix nets Drive non chargés pour le compte admin. Reconnectez-vous après déploiement Google Script."
      : selectedAdminPrenetClient
        ? selectedAdminPrenetRefs.length
          ? "Aucun prix net ne correspond aux references selectionnees pour ce client."
          : "Aucun prix net disponible pour ce client."
        : "Aucun prix net ne correspond à cette recherche.";
    adminPrenetBody.innerHTML = `<tr><td colspan="7" class="admin-empty">${escapeHtml(message)}</td></tr>`;
    return;
  }
  adminPrenetBody.innerHTML = rows.map((row) => `
    <tr>
      <td><strong>${escapeHtml(row.commercial)}</strong></td>
      <td>${escapeHtml(row.sector)}</td>
      <td><strong>${escapeHtml(row.clientName)}</strong>${row.clientCode ? `<small>${escapeHtml(row.clientCode)}</small>` : ""}</td>
      <td><strong>${escapeHtml(row.ref || "-")}</strong></td>
      <td>${escapeHtml(row.designation || "-")}</td>
      <td class="numeric">${formatNumber(row.quantity)}</td>
      <td class="numeric"><strong>${formatter.format(row.price)}</strong></td>
    </tr>
  `).join("");
}

function normalizeRefForMatchClient(ref) {
  const value = String(ref || "").trim().toUpperCase();
  if (/^\d+$/.test(value)) return String(parseInt(value, 10));
  return value;
}

function findAdminPurchaseCatalogEntry(ref) {
  const key = normalizeRefForMatchClient(ref);
  return adminPurchaseCatalog.find((item) => normalizeRefForMatchClient(item.ref) === key) || null;
}

async function loadPurchaseComparatif() {
  if (!adminPurchaseBody) return;
  if (adminPurchaseStatus) adminPurchaseStatus.textContent = "Chargement du comparatif...";
  try {
    const result = await postService({ action: "getPurchaseComparatif", ...refreshParam("purchase") });
    adminPurchaseCatalog = Array.isArray(result.catalog) ? result.catalog : [];
    adminPurchaseLastDiff = result.lastDiff || null;
    adminPurchaseHistoryDates = Array.isArray(result.historyDates) ? result.historyDates : [];
    adminPurchaseLoaded = true;
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = "";
  } catch (error) {
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = error.message || "Comparatif indisponible pour le moment.";
  }
  renderAdminPurchase();
  // Statistiques/Direction peuvent avoir déjà tenté leur propre rendu avant que
  // ce chargement (utilisé pour la marge) ne soit terminé. On les rafraîchit
  // ici si elles sont visibles, pour ne pas rester bloqué sur une marge à "—"
  // si ce chargement se termine après celui des données clients/CA.
  if (statsView && !statsView.classList.contains("is-hidden")) renderCommercialStats();
  if (adminDirectionView && !adminDirectionView.classList.contains("is-hidden")) renderAdminDirection();
}

function getAdminPurchaseSourceRows() {
  if (adminPurchaseLastDiff && Array.isArray(adminPurchaseLastDiff.rows)) {
    return adminPurchaseLastDiff.rows.map((row) => ({ ...row }));
  }
  // Pas encore de comparatif : on affiche le catalogue seul (prix de vente editables).
  return adminPurchaseCatalog.map((item) => ({
    ref: item.ref,
    designation: item.designation,
    oldPa: null,
    oldDate: null,
    newPa: null,
    sellingPrice: item.sellingPrice != null ? Number(item.sellingPrice) : null,
    margin: null,
    status: "catalogue",
  }));
}

function getAdminPurchaseRows() {
  const query = normalize(adminPurchaseSearch?.value || "");
  let rows = getAdminPurchaseSourceRows().map((row) => ({
    ...row,
    gap: row.oldPa != null && row.newPa != null ? row.newPa - row.oldPa : null,
  }));
  if (query) {
    rows = rows.filter((row) => normalize([row.ref || "", row.designation || ""].join(" ")).includes(query));
  }
  if (adminPurchaseStatusFilter === "margeFaible") {
    rows = rows.filter((row) => row.margin != null && row.margin < 0.3);
  } else if (adminPurchaseStatusFilter) {
    rows = rows.filter((row) => row.status === adminPurchaseStatusFilter);
  }
  if (adminPurchaseSortField) {
    const field = adminPurchaseSortField;
    rows = rows.slice().sort((a, b) => {
      const av = a[field];
      const bv = b[field];
      const aNum = av === null || av === undefined ? -Infinity : Number(av);
      const bNum = bv === null || bv === undefined ? -Infinity : Number(bv);
      const diff = aNum - bNum;
      if (diff !== 0) return adminPurchaseSortDirection === "desc" ? -diff : diff;
      return String(a.ref || "").localeCompare(String(b.ref || ""));
    });
  } else {
    rows = rows.slice().sort((a, b) => String(a.ref || "").localeCompare(String(b.ref || "")));
  }
  return rows;
}

function setAdminPurchaseSort(field) {
  if (adminPurchaseSortField === field) {
    adminPurchaseSortDirection = adminPurchaseSortDirection === "asc" ? "desc" : "asc";
  } else {
    adminPurchaseSortField = field;
    adminPurchaseSortDirection = "asc";
  }
  renderAdminPurchase();
}

function renderAdminPurchaseSortIcons() {
  document.querySelectorAll("[data-admin-purchase-sort-icon]").forEach((icon) => {
    const field = icon.dataset.adminPurchaseSortIcon;
    icon.classList.remove("is-asc", "is-desc");
    if (adminPurchaseSortField === field) icon.classList.add(adminPurchaseSortDirection === "desc" ? "is-desc" : "is-asc");
  });
}

const ADMIN_PURCHASE_STATUS_LABELS = {
  hausse: "Hausse",
  baisse: "Baisse",
  stable: "Stable",
  nouveau: "Nouveau",
  rupture: "Rupture",
  catalogue: "Catalogue",
};

function renderAdminPurchaseSummary() {
  const summary = adminPurchaseLastDiff?.summary || {};
  if (adminPurchaseCountHausse) adminPurchaseCountHausse.textContent = formatNumber(summary.hausse || 0);
  if (adminPurchaseCountBaisse) adminPurchaseCountBaisse.textContent = formatNumber(summary.baisse || 0);
  if (adminPurchaseCountStable) adminPurchaseCountStable.textContent = formatNumber(summary.stable || 0);
  if (adminPurchaseCountNouveau) adminPurchaseCountNouveau.textContent = formatNumber(summary.nouveau || 0);
  if (adminPurchaseCountRupture) adminPurchaseCountRupture.textContent = formatNumber(summary.rupture || 0);
  if (adminPurchaseCountMargeFaible) adminPurchaseCountMargeFaible.textContent = formatNumber(summary.margeFaible || 0);
  if (adminPurchaseLastImport) {
    adminPurchaseLastImport.textContent = adminPurchaseLastDiff
      ? `Dernier import : ${adminPurchaseLastDiff.date}${adminPurchaseLastDiff.previousDate ? ` (comparé au ${adminPurchaseLastDiff.previousDate})` : " (premier import)"}${adminPurchaseHistoryDates.length ? ` · ${adminPurchaseHistoryDates.length} date(s) conservée(s)` : ""}`
      : "Aucun import pour le moment.";
  }
  adminPurchaseSummary?.querySelectorAll("[data-admin-purchase-filter]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.adminPurchaseFilter === adminPurchaseStatusFilter && !!adminPurchaseStatusFilter);
  });
  if (adminPurchaseStatusSelect) {
    adminPurchaseStatusSelect.value = adminPurchaseStatusFilter === "margeFaible" ? "" : adminPurchaseStatusFilter;
  }
}

function setAdminPurchaseStatusFilter(status) {
  adminPurchaseStatusFilter = adminPurchaseStatusFilter === status ? "" : status;
  renderAdminPurchase();
}

function renderAdminPurchase() {
  if (!adminPurchaseBody) return;
  renderAdminPurchaseSortIcons();
  renderAdminPurchaseSummary();
  const rows = getAdminPurchaseRows();
  if (adminPurchaseCount) adminPurchaseCount.textContent = `${formatNumber(rows.length)} référence${rows.length > 1 ? "s" : ""}`;
  if (!rows.length) {
    const message = adminPurchaseLoaded
      ? "Aucune référence ne correspond à cette recherche."
      : "Déposez votre export Schuller ci-dessus pour lancer le premier comparatif.";
    adminPurchaseBody.innerHTML = `<tr><td colspan="8" class="admin-empty">${escapeHtml(message)}</td></tr>`;
    return;
  }
  adminPurchaseBody.innerHTML = rows.map((row) => {
    const isRupture = row.status === "rupture";
    const isMargeFaible = row.margin != null && row.margin < 0.3;
    const rowClasses = [isRupture ? "is-rupture-row" : "", isMargeFaible ? "is-marge-faible-row" : ""].filter(Boolean).join(" ");
    const ecart = row.gap;
    const ecartPct = ecart != null && row.oldPa ? (ecart / row.oldPa) * 100 : null;
    const statusLabel = ADMIN_PURCHASE_STATUS_LABELS[row.status] || row.status || "-";
    return `
    <tr class="${rowClasses}" data-admin-purchase-row="${escapeHtml(row.ref || "")}">
      <td><strong>${escapeHtml(row.ref || "-")}</strong></td>
      <td>${escapeHtml(row.designation || "-")}</td>
      <td class="numeric">
        <input type="number" step="0.01" min="0" class="admin-purchase-price-input" data-admin-purchase-price-input="${escapeHtml(row.ref || "")}" value="${row.sellingPrice != null ? row.sellingPrice : ""}" placeholder="—" />
      </td>
      <td class="numeric">${row.oldPa != null ? formatter.format(row.oldPa) : "-"}${row.oldDate ? `<small>${escapeHtml(row.oldDate)}</small>` : ""}</td>
      <td class="numeric"><strong>${row.newPa != null ? formatter.format(row.newPa) : "-"}</strong></td>
      <td class="numeric">${ecart != null ? `${ecart >= 0 ? "+" : ""}${formatter.format(ecart)}${ecartPct != null ? `<small>${ecart >= 0 ? "+" : ""}${ecartPct.toFixed(1)}%</small>` : ""}` : "-"}</td>
      <td class="numeric">${row.margin != null ? `${(row.margin * 100).toFixed(1)}%` : "-"}</td>
      <td><span class="admin-purchase-badge is-${escapeHtml(row.status || "catalogue")}">${escapeHtml(statusLabel)}</span></td>
    </tr>
  `;
  }).join("");
}

async function exportAdminPurchaseComparatif() {
  const rows = getAdminPurchaseSourceRows()
    .map((row) => {
      const gap = row.oldPa != null && row.newPa != null ? Number(row.newPa) - Number(row.oldPa) : null;
      return { ...row, gap, gapPct: gap != null && Number(row.oldPa) ? gap / Number(row.oldPa) : null };
    })
    .sort((a, b) => String(a.ref || "").localeCompare(String(b.ref || ""), "fr", { numeric: true }));
  if (!rows.length) {
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = "Aucune donnée à télécharger.";
    return;
  }

  const originalLabel = adminPurchaseExport?.textContent || "Télécharger le comparatif complet";
  if (adminPurchaseExport) {
    adminPurchaseExport.disabled = true;
    adminPurchaseExport.textContent = "Création du fichier…";
  }
  if (adminPurchaseStatus) adminPurchaseStatus.textContent = "Création du comparatif Excel complet…";

  try {
    const ExcelJS = await loadExcelJs();
    let purchaseHistory = { dates: [], items: {} };
    try {
      const historyResult = await postService({ action: "getPurchasePriceHistory" });
      purchaseHistory = {
        dates: Array.isArray(historyResult.dates) ? historyResult.dates : [],
        items: historyResult.items && typeof historyResult.items === "object" ? historyResult.items : {},
      };
    } catch (historyError) {
      // The latest comparison remains exportable if the historical endpoint is
      // temporarily unavailable (for example during the first deployment).
    }
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Schuller Eh'Klar France";
    workbook.created = new Date();
    const sheet = workbook.addWorksheet("Comparatif complet", {
      views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    sheet.columns = [
      { width: 15 }, { width: 46 }, { width: 17 }, { width: 15 }, { width: 16 }, { width: 15 },
      { width: 16 }, { width: 14 }, { width: 13 }, { width: 13 }, { width: 15 },
    ];

    sheet.mergeCells("A1:K1");
    sheet.getCell("A1").value = "Comparatif complet des prix d'achat";
    sheet.getCell("A1").font = { bold: true, size: 20, color: { argb: "FF171717" } };
    sheet.getCell("A1").alignment = { vertical: "middle" };
    sheet.getRow(1).height = 30;
    sheet.mergeCells("A2:K2");
    sheet.getCell("A2").value = `Schuller Eh'Klar France · Exporté le ${new Date().toLocaleDateString("fr-FR")}`;
    sheet.getCell("A2").font = { size: 10, color: { argb: "FF5F6B7A" } };

    const summary = adminPurchaseLastDiff?.summary || {};
    sheet.mergeCells("A3:K3");
    sheet.getCell("A3").value = `${rows.length} références · ${summary.hausse || 0} hausse(s) · ${summary.baisse || 0} baisse(s) · ${summary.stable || 0} stable(s) · ${summary.nouveau || 0} nouveauté(s) · ${summary.rupture || 0} rupture(s)`;
    sheet.getCell("A3").font = { bold: true, size: 10, color: { argb: "FF374151" } };

    const headers = ["Référence", "Désignation", "Prix vente net", "Ancien PA", "Date ancien PA", "Nouveau PA", "Date nouveau PA", "Écart €", "Écart %", "Marge %", "Statut"];
    const header = sheet.getRow(5);
    header.values = headers;
    header.height = 24;
    header.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE30613" } };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    });

    const euroFormat = '#,##0.00 "€"';
    const border = { bottom: { style: "thin", color: { argb: "FFE5E7EB" } } };
    rows.forEach((item, index) => {
      const line = sheet.getRow(6 + index);
      line.values = [
        String(item.ref || ""), item.designation || "",
        item.sellingPrice != null ? Number(item.sellingPrice) : null,
        item.oldPa != null ? Number(item.oldPa) : null,
        item.oldDate || adminPurchaseLastDiff?.previousDate || "",
        item.newPa != null ? Number(item.newPa) : null,
        item.newDate || adminPurchaseLastDiff?.date || "",
        item.gap, item.gapPct, item.margin != null ? Number(item.margin) : null,
        ADMIN_PURCHASE_STATUS_LABELS[item.status] || item.status || "-",
      ];
      line.height = 20;
      line.eachCell({ includeEmpty: true }, (cell, column) => {
        cell.border = border;
        cell.alignment = { vertical: "middle", horizontal: column >= 3 && column <= 10 ? "right" : "left", wrapText: column === 2 };
        if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F7F8" } };
      });
      line.getCell(1).font = { bold: true };
      [3, 4, 6, 8].forEach((column) => { line.getCell(column).numFmt = euroFormat; });
      [9, 10].forEach((column) => { line.getCell(column).numFmt = "0.0%"; });
      const statusColor = item.status === "hausse" || (item.margin != null && item.margin < 0.3)
        ? "FFB3271F"
        : item.status === "baisse" ? "FF1E9E5A" : item.status === "rupture" ? "FF2F5FD6" : "FF374151";
      line.getCell(11).font = { bold: true, color: { argb: statusColor } };
    });

    sheet.autoFilter = { from: "A5", to: `K${5 + rows.length}` };

    if (purchaseHistory.dates.length && Object.keys(purchaseHistory.items).length) {
      const historyDates = purchaseHistory.dates.slice();
      const historySheet = workbook.addWorksheet("Historique long terme", {
        views: [{ state: "frozen", ySplit: 5, xSplit: 2, showGridLines: false }],
        pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
      });
      const historyHeaders = ["Référence", "Désignation", ...historyDates, "Premier PA", "Dernier PA", "Évolution €", "Évolution %"];
      historySheet.columns = historyHeaders.map((_, index) => ({ width: index === 1 ? 46 : index === 0 ? 15 : 14 }));
      const lastColumnLetter = historySheet.getColumn(historyHeaders.length).letter;
      historySheet.mergeCells(`A1:${lastColumnLetter}1`);
      historySheet.getCell("A1").value = "Historique complet des prix d'achat";
      historySheet.getCell("A1").font = { bold: true, size: 20, color: { argb: "FF171717" } };
      historySheet.getRow(1).height = 30;
      historySheet.mergeCells(`A2:${lastColumnLetter}2`);
      historySheet.getCell("A2").value = `${historyDates.length} import(s) conservé(s) · du ${historyDates[0]} au ${historyDates[historyDates.length - 1]}`;
      historySheet.getCell("A2").font = { size: 10, color: { argb: "FF5F6B7A" } };
      historySheet.mergeCells(`A3:${lastColumnLetter}3`);
      historySheet.getCell("A3").value = "Une colonne par import permet de suivre chaque hausse ou baisse dans le temps.";
      historySheet.getCell("A3").font = { italic: true, size: 10, color: { argb: "FF374151" } };
      const historyHeader = historySheet.getRow(5);
      historyHeader.values = historyHeaders;
      historyHeader.height = 28;
      historyHeader.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE30613" } };
        cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 9 };
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      });
      const historyRows = Object.values(purchaseHistory.items).sort((a, b) => String(a.ref || "").localeCompare(String(b.ref || ""), "fr", { numeric: true }));
      historyRows.forEach((item, index) => {
        const values = historyDates.map((date) => item.prices?.[date] != null ? Number(item.prices[date]) : null);
        const available = values.filter((value) => value != null && Number.isFinite(value));
        const firstPrice = available.length ? available[0] : null;
        const lastPrice = available.length ? available[available.length - 1] : null;
        const evolution = firstPrice != null && lastPrice != null ? lastPrice - firstPrice : null;
        const evolutionPct = evolution != null && firstPrice ? evolution / firstPrice : null;
        const line = historySheet.getRow(6 + index);
        line.values = [String(item.ref || ""), item.designation || "", ...values, firstPrice, lastPrice, evolution, evolutionPct];
        line.eachCell({ includeEmpty: true }, (cell, column) => {
          cell.border = border;
          cell.alignment = { vertical: "middle", horizontal: column >= 3 ? "right" : "left", wrapText: column === 2 };
          if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F7F8" } };
          if (column >= 3 && column < historyHeaders.length) cell.numFmt = euroFormat;
        });
        line.getCell(1).font = { bold: true };
        line.getCell(historyHeaders.length).numFmt = "0.0%";
        if (evolution != null) line.getCell(historyHeaders.length - 1).font = { bold: true, color: { argb: evolution > 0 ? "FFB3271F" : evolution < 0 ? "FF1E9E5A" : "FF374151" } };
      });
      historySheet.autoFilter = { from: "A5", to: `${lastColumnLetter}${5 + historyRows.length}` };
    }
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    downloadBlob(`Comparatif_prix_achat_${todayInputDate()}.xlsx`, blob);
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = purchaseHistory.dates.length
      ? `Historique complet téléchargé : ${formatNumber(rows.length)} références sur ${purchaseHistory.dates.length} import(s).`
      : `Comparatif complet téléchargé : ${formatNumber(rows.length)} références.`;
  } catch (error) {
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = error.message || "Téléchargement du comparatif impossible.";
  } finally {
    if (adminPurchaseExport) {
      adminPurchaseExport.disabled = false;
      adminPurchaseExport.textContent = originalLabel;
    }
  }
}

function fixSheetDimensions(sheet) {
  // Certains exports (ERP fournisseur) declarent une plage "!ref" incorrecte
  // (trop courte), ce qui tronque la lecture a quelques lignes seulement.
  // On recalcule la vraie plage a partir des cellules reellement presentes.
  let maxRow = 0;
  let maxCol = 0;
  let found = false;
  Object.keys(sheet).forEach((key) => {
    if (key[0] === "!") return;
    const cell = XLSX.utils.decode_cell(key);
    if (cell.r > maxRow) maxRow = cell.r;
    if (cell.c > maxCol) maxCol = cell.c;
    found = true;
  });
  if (found) {
    sheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxRow, c: maxCol } });
  }
  return sheet;
}

function parseSchullerExportRows(workbook) {
  const sheetName = workbook.SheetNames[0];
  const sheet = fixSheetDimensions(workbook.Sheets[sheetName]);
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  const rows = [];
  for (let index = 1; index < raw.length; index += 1) {
    const line = raw[index];
    if (!line || !line.length) continue;
    const ref = String(line[0] ?? "").trim();
    const designation = String(line[2] ?? "").trim();
    const paRaw = line[9];
    const pa = typeof paRaw === "number" ? paRaw : parseFloat(String(paRaw ?? "").replace(",", "."));
    if (!ref || !isFinite(pa)) continue;
    if (/gesamtsumme/i.test(ref)) continue;
    rows.push({ ref, designation, pa });
  }
  return rows;
}

async function handleAdminPurchaseFile(file) {
  if (!file || adminPurchaseImporting) return;
  adminPurchaseImporting = true;
  if (adminPurchaseStatus) adminPurchaseStatus.textContent = "Lecture du fichier...";
  if (adminPurchaseDropzone) adminPurchaseDropzone.classList.add("is-dragover");
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const rows = parseSchullerExportRows(workbook);
    if (!rows.length) {
      if (adminPurchaseStatus) adminPurchaseStatus.textContent = "Aucune ligne exploitable trouvée dans ce fichier (colonnes A/C/J attendues).";
      return;
    }
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = `Import de ${rows.length} références en cours...`;
    const result = await postService({ action: "importPurchasePriceExport", rows: JSON.stringify(rows) });
    importRefreshPending.purchase = true;
    adminPurchaseLastDiff = result.lastDiff || null;
    adminPurchaseHistoryDates = Array.isArray(result.historyDates) ? result.historyDates : adminPurchaseHistoryDates;
    if (adminPurchaseStatus) {
      const s = adminPurchaseLastDiff?.summary || {};
      adminPurchaseStatus.textContent = `Comparatif mis à jour : ${formatNumber(s.hausse || 0)} hausse(s), ${formatNumber(s.baisse || 0)} baisse(s), ${formatNumber(s.rupture || 0)} rupture(s).`;
    }
    renderAdminPurchase();
  } catch (error) {
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = error.message || "Import impossible. Vérifiez le fichier puis réessayez.";
  } finally {
    adminPurchaseImporting = false;
    if (adminPurchaseDropzone) adminPurchaseDropzone.classList.remove("is-dragover");
  }
}

async function saveAdminPurchasePrice(ref, rawValue) {
  const price = parseFloat(String(rawValue).replace(",", "."));
  if (!ref || !isFinite(price) || price < 0) {
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = "Prix de vente invalide.";
    renderAdminPurchase();
    return;
  }
  const catalogEntry = findAdminPurchaseCatalogEntry(ref);
  const diffRow = adminPurchaseLastDiff?.rows?.find((row) => normalizeRefForMatchClient(row.ref) === normalizeRefForMatchClient(ref));
  const designation = catalogEntry?.designation || diffRow?.designation || "";
  try {
    await postService({ action: "savePurchaseCatalogPrice", ref, sellingPrice: price, designation });
    if (catalogEntry) {
      catalogEntry.sellingPrice = price;
    } else {
      adminPurchaseCatalog.push({ ref, designation, sellingPrice: price });
    }
    if (diffRow) {
      diffRow.sellingPrice = price;
      diffRow.margin = diffRow.newPa != null ? 1 - (diffRow.newPa / price) : null;
    }
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = `Prix de vente net enregistré pour ${ref}.`;
  } catch (error) {
    if (adminPurchaseStatus) adminPurchaseStatus.textContent = error.message || "Enregistrement du prix impossible.";
  }
  renderAdminPurchase();
}

const RUPTURE_STATUS_LABELS = {
  nouveau: "Nouveau",
  repousse: "Date repoussée",
  ameliore: "Date avancée",
  toujours: "Toujours en rupture",
};
const RUPTURE_STATUS_BADGE_CLASS = {
  nouveau: "is-nouveau",
  repousse: "is-hausse",
  ameliore: "is-baisse",
  toujours: "is-stable",
};

async function extractRupturePdfLines(file) {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const lines = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rowsByY = new Map();
    content.items.forEach((item) => {
      const y = Math.round(item.transform[5]);
      if (!rowsByY.has(y)) rowsByY.set(y, []);
      rowsByY.get(y).push(item);
    });
    const sortedYs = Array.from(rowsByY.keys()).sort((a, b) => b - a);
    sortedYs.forEach((y) => {
      const items = rowsByY.get(y).sort((a, b) => a.transform[4] - b.transform[4]);
      const text = items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();
      if (text) lines.push(text);
    });
  }
  return lines;
}

function parseRuptureExportLines(lines) {
  const rows = [];
  const lineRe = /^(\d{3,})\s+(.+?)\s+([\d.,]+)\s+([\d.,]+)(?:\s+(\d{2}\.\d{2}\.\d{4})\s+(\d+))?$/;
  lines.forEach((line) => {
    const match = line.match(lineRe);
    if (!match) return;
    const ref = match[1].trim();
    const designation = match[2].trim();
    const packQtyRaw = match[3];
    const stockRaw = match[4];
    const returnDate = match[5] || null;
    const week = match[6] ? parseInt(match[6], 10) : null;
    if (/gesamtsumme/i.test(ref) || /gesamtsumme/i.test(designation)) return;
    rows.push({
      ref,
      designation,
      packQty: parseFloat(packQtyRaw.replace(",", ".")),
      stock: parseFloat(stockRaw.replace(",", ".")),
      returnDate,
      week,
    });
  });
  return rows;
}

async function handleAdminRuptureFile(file) {
  if (!file || adminRuptureImporting) return;
  adminRuptureImporting = true;
  if (adminRuptureStatus) adminRuptureStatus.textContent = "Lecture du fichier...";
  if (adminRuptureDropzone) adminRuptureDropzone.classList.add("is-dragover");
  try {
    const lines = await extractRupturePdfLines(file);
    const rows = parseRuptureExportLines(lines);
    if (!rows.length) {
      if (adminRuptureStatus) adminRuptureStatus.textContent = "Aucune ligne exploitable trouvée dans ce PDF.";
      return;
    }
    if (adminRuptureStatus) adminRuptureStatus.textContent = `Import de ${rows.length} référence(s) en cours...`;
    const result = await postService({ action: "importRuptureExport", rows: JSON.stringify(rows) });
    importRefreshPending.rupture = true;
    adminRuptureLastDiff = result.lastDiff || null;
    adminRuptureOpenHistoryRef = null;
    adminRuptureHistoryCache = {};
    if (adminRuptureStatus) {
      const s = adminRuptureLastDiff?.summary || {};
      adminRuptureStatus.textContent = `Suivi mis à jour : ${formatNumber(s.nouveau || 0)} nouvelle(s), ${formatNumber(s.repousse || 0)} date(s) repoussée(s), ${formatNumber(s.retour || 0)} retour(s) en stock.`;
    }
    renderAdminRupture();
  } catch (error) {
    if (adminRuptureStatus) adminRuptureStatus.textContent = error.message || "Import impossible. Vérifiez le fichier puis réessayez.";
  } finally {
    adminRuptureImporting = false;
    if (adminRuptureDropzone) adminRuptureDropzone.classList.remove("is-dragover");
  }
}

async function loadRuptureComparatif() {
  if (!adminRuptureBody) return;
  if (adminRuptureStatus) adminRuptureStatus.textContent = "Chargement du suivi...";
  try {
    const result = await postService({ action: "getRuptureComparatif", ...refreshParam("rupture") });
    adminRuptureLastDiff = result.lastDiff || null;
    adminRuptureLoaded = true;
    if (adminRuptureStatus) adminRuptureStatus.textContent = "";
  } catch (error) {
    if (adminRuptureStatus) adminRuptureStatus.textContent = error.message || "Suivi indisponible pour le moment.";
  }
  renderAdminRupture();
}

function getAdminRuptureRows() {
  let rows = adminRuptureLastDiff && Array.isArray(adminRuptureLastDiff.rows) ? adminRuptureLastDiff.rows.map((row) => ({ ...row })) : [];
  const query = normalize(adminRuptureSearch?.value || "");
  if (query) {
    rows = rows.filter((row) => normalize([row.ref, row.designation].filter(Boolean).join(" ")).includes(query));
  }
  if (adminRuptureStatusFilter === "sansDate") {
    rows = rows.filter((row) => !row.returnDate);
  } else if (adminRuptureStatusFilter) {
    rows = rows.filter((row) => row.status === adminRuptureStatusFilter);
  }
  if (adminRuptureSortField) {
    const field = adminRuptureSortField;
    const toMs = (value) => {
      if (!value) return null;
      const parts = String(value).split(".");
      return parts.length === 3 ? new Date(parts[2], parts[1] - 1, parts[0]).getTime() : null;
    };
    rows.sort((a, b) => {
      let diff = 0;
      if (field === "returnDate") {
        const ma = toMs(a.returnDate);
        const mb = toMs(b.returnDate);
        if (ma === null && mb === null) diff = 0;
        else if (ma === null) diff = 1;
        else if (mb === null) diff = -1;
        else diff = ma - mb;
      } else if (field === "week") {
        const wa = a.week == null ? Infinity : a.week;
        const wb = b.week == null ? Infinity : b.week;
        diff = wa - wb;
      }
      return adminRuptureSortDirection === "desc" ? -diff : diff;
    });
  }
  return rows;
}

function setAdminRuptureSort(field) {
  if (adminRuptureSortField === field) {
    adminRuptureSortDirection = adminRuptureSortDirection === "asc" ? "desc" : "asc";
  } else {
    adminRuptureSortField = field;
    adminRuptureSortDirection = "asc";
  }
  renderAdminRupture();
}

function setAdminRuptureStatusFilter(status) {
  adminRuptureStatusFilter = adminRuptureStatusFilter === status ? "" : status;
  renderAdminRupture();
}

function renderAdminRuptureSummary() {
  const summary = adminRuptureLastDiff?.summary || {};
  if (adminRuptureCountTotal) adminRuptureCountTotal.textContent = formatNumber(summary.total || 0);
  if (adminRuptureCountNouveau) adminRuptureCountNouveau.textContent = formatNumber(summary.nouveau || 0);
  if (adminRuptureCountRepousse) adminRuptureCountRepousse.textContent = formatNumber(summary.repousse || 0);
  if (adminRuptureCountAmeliore) adminRuptureCountAmeliore.textContent = formatNumber(summary.ameliore || 0);
  if (adminRuptureCountSansDate) adminRuptureCountSansDate.textContent = formatNumber(summary.sansDate || 0);
  if (adminRuptureCountRetour) adminRuptureCountRetour.textContent = formatNumber(summary.retour || 0);
  if (adminRuptureLastImport) {
    adminRuptureLastImport.textContent = adminRuptureLastDiff
      ? `Dernier import : ${adminRuptureLastDiff.date}${adminRuptureLastDiff.previousDate ? ` (comparé au ${adminRuptureLastDiff.previousDate})` : " (premier import)"}`
      : "Aucun import pour le moment.";
  }
  adminRuptureSummary?.querySelectorAll("[data-admin-rupture-filter]").forEach((button) => {
    const status = button.dataset.adminRuptureFilter;
    button.classList.toggle("is-active", status !== "retour" && status === adminRuptureStatusFilter);
  });
  if (adminRuptureStatusSelect) {
    adminRuptureStatusSelect.value = adminRuptureStatusFilter === "sansDate" ? "" : adminRuptureStatusFilter;
  }
  const retours = adminRuptureLastDiff?.retours || [];
  if (adminRuptureRetourBox) {
    if (!retours.length) {
      adminRuptureRetourBox.classList.add("is-hidden");
      adminRuptureRetourBox.innerHTML = "";
    } else {
      adminRuptureRetourBox.classList.remove("is-hidden");
      // Chaque reference de retour est cliquable : ca affiche son historique de rupture
      // (dates, retours precedents) via le meme endpoint getRuptureHistory que la table principale,
      // meme si la reference n'y figure plus (elle est sortie du suivi puisqu'elle est de nouveau en stock).
      const items = retours.map((r) => {
        const ref = r.ref || "";
        const isOpen = adminRuptureRetourOpenRef === ref;
        let historyHtml = "";
        if (isOpen) {
          const historyEntries = adminRuptureHistoryCache[ref];
          if (Array.isArray(historyEntries)) {
            historyHtml = historyEntries.length
              ? `<ul class="admin-rupture-history-list">${historyEntries.map((h) => `<li>${escapeHtml(h.date || "-")} : ${h.backInStock ? "retour en stock" : `retour prévu ${escapeHtml(h.returnDate || "date inconnue")}${h.week ? ` (sem. ${escapeHtml(String(h.week))})` : ""}`}</li>`).join("")}</ul>`
              : `<p class="admin-empty">Aucun historique disponible.</p>`;
          } else {
            historyHtml = `<p class="admin-empty">Chargement de l'historique...</p>`;
          }
        }
        return `
          <span class="admin-rupture-retour-item">
            <button type="button" class="admin-rupture-retour-btn" data-admin-rupture-retour-ref="${escapeHtml(ref)}" aria-expanded="${isOpen ? "true" : "false"}">${escapeHtml(ref)} - ${escapeHtml(r.designation || "")}</button>
            ${isOpen ? `<span class="admin-rupture-retour-history">${historyHtml}</span>` : ""}
          </span>`;
      }).join("");
      adminRuptureRetourBox.innerHTML = `<div class="admin-purchase-meta"><p><strong>${retours.length} référence(s) de retour en stock cette semaine</strong> (cliquez sur une référence pour voir son historique) :</p><div class="admin-rupture-retour-list">${items}</div></div>`;
    }
  }
}

async function toggleAdminRuptureRetourHistory(ref) {
  if (adminRuptureRetourOpenRef === ref) {
    adminRuptureRetourOpenRef = null;
    renderAdminRuptureSummary();
    return;
  }
  adminRuptureRetourOpenRef = ref;
  renderAdminRuptureSummary();
  if (!adminRuptureHistoryCache[ref]) {
    try {
      const result = await postService({ action: "getRuptureHistory", ref, ...refreshParam("rupture") });
      adminRuptureHistoryCache[ref] = Array.isArray(result.history) ? result.history : [];
    } catch (error) {
      adminRuptureHistoryCache[ref] = [];
    }
    if (adminRuptureRetourOpenRef === ref) renderAdminRuptureSummary();
  }
}

function renderAdminRuptureRows(rows) {
  if (!adminRuptureBody) return;
  if (!rows.length) {
    let message = "Chargement...";
    if (adminRuptureLoaded) {
      message = adminRuptureLastDiff ? "Aucune référence ne correspond à ce filtre." : "Déposez le PDF fournisseur ci-dessus pour lancer le premier suivi.";
    }
    adminRuptureBody.innerHTML = `<tr><td colspan="8" class="admin-empty">${escapeHtml(message)}</td></tr>`;
    return;
  }
  adminRuptureBody.innerHTML = rows.map((row) => {
    const badgeClass = RUPTURE_STATUS_BADGE_CLASS[row.status] || "is-stable";
    const statusLabel = RUPTURE_STATUS_LABELS[row.status] || row.status || "-";
    const isOpen = adminRuptureOpenHistoryRef === row.ref;
    let historyHtml = "";
    if (isOpen) {
      const historyEntries = adminRuptureHistoryCache[row.ref];
      if (Array.isArray(historyEntries)) {
        historyHtml = historyEntries.length
          ? `<ul class="admin-rupture-history-list">${historyEntries.map((h) => `<li>${escapeHtml(h.date || "-")} : ${h.backInStock ? "retour en stock" : `retour prévu ${escapeHtml(h.returnDate || "date inconnue")}${h.week ? ` (sem. ${escapeHtml(String(h.week))})` : ""}`}</li>`).join("")}</ul>`
          : `<p class="admin-empty">Aucun historique disponible.</p>`;
      } else {
        historyHtml = `<p class="admin-empty">Chargement de l'historique...</p>`;
      }
    }
    const mainRow = `
    <tr data-admin-rupture-row="${escapeHtml(row.ref || "")}">
      <td><strong>${escapeHtml(row.ref || "-")}</strong></td>
      <td>${escapeHtml(row.designation || "-")}</td>
      <td class="numeric">${row.packQty != null ? formatNumber(row.packQty) : "-"}</td>
      <td class="numeric">${row.returnDate ? escapeHtml(row.returnDate) : "—"}${row.previousReturnDate && row.previousReturnDate !== row.returnDate ? `<small>était ${escapeHtml(row.previousReturnDate)}</small>` : ""}</td>
      <td class="numeric">${row.week != null ? row.week : "-"}</td>
      <td><span class="admin-purchase-badge ${badgeClass}">${escapeHtml(statusLabel)}</span></td>
      <td>${escapeHtml(row.sinceDate || "-")}</td>
      <td><button type="button" class="ghost-button compact" data-admin-rupture-history-btn="${escapeHtml(row.ref || "")}">${isOpen ? "Masquer" : "Voir"}</button></td>
    </tr>`;
    const historyRow = isOpen ? `<tr class="admin-rupture-history-row"><td colspan="8">${historyHtml}</td></tr>` : "";
    return mainRow + historyRow;
  }).join("");
}

function renderAdminRupture() {
  const rows = getAdminRuptureRows();
  if (adminRuptureCount) adminRuptureCount.textContent = `${formatNumber(rows.length)} référence${rows.length > 1 ? "s" : ""}`;
  renderAdminRuptureRows(rows);
  renderAdminRuptureSummary();
  document.querySelectorAll("[data-admin-rupture-sort-icon]").forEach((icon) => {
    const field = icon.dataset.adminRuptureSortIcon;
    icon.classList.remove("is-asc", "is-desc");
    if (adminRuptureSortField === field) icon.classList.add(adminRuptureSortDirection === "desc" ? "is-desc" : "is-asc");
  });
}

async function toggleAdminRuptureHistory(ref) {
  if (adminRuptureOpenHistoryRef === ref) {
    adminRuptureOpenHistoryRef = null;
    renderAdminRupture();
    return;
  }
  adminRuptureOpenHistoryRef = ref;
  renderAdminRupture();
  if (!adminRuptureHistoryCache[ref]) {
    try {
      const result = await postService({ action: "getRuptureHistory", ref, ...refreshParam("rupture") });
      adminRuptureHistoryCache[ref] = Array.isArray(result.history) ? result.history : [];
    } catch (error) {
      adminRuptureHistoryCache[ref] = [];
    }
    if (adminRuptureOpenHistoryRef === ref) renderAdminRupture();
  }
}

const STOCK_STATUS_LABELS = {
  nouveau: "Nouveau",
  hausse: "Hausse",
  baisse: "Baisse",
  stable: "Stable",
  disparu: "Rupture potentielle",
};
const STOCK_STATUS_BADGE_CLASS = {
  nouveau: "is-nouveau",
  hausse: "is-hausse",
  baisse: "is-baisse",
  stable: "is-stable",
  disparu: "is-rupture",
};

function detectStockHeaderColumns(row) {
  const keys = (row || []).map((cell) => normalize(String(cell ?? "").trim()));
  const findIndex = (patterns) => keys.findIndex((key) => key && patterns.some((pattern) => key.includes(pattern)));
  const refIdx = findIndex(["artikel", "reference", "ref", "code", "sku"]);
  const designationIdx = findIndex(["bezeichnung", "designation", "libelle"]);
  const designation2Idx = findIndex(["name 2", "name2", "detail", "complement"]);
  const qtyIdx = findIndex(["lagermenge", "quantite", "stock", "qty", "qte"]);
  const unitIdx = findIndex(["einh", "unite", "unit"]);
  if (refIdx === -1 || qtyIdx === -1) return null;
  return { refIdx, designationIdx, designation2Idx, qtyIdx, unitIdx };
}

async function extractStockFileRows(file) {
  const name = file.name.toLowerCase();
  let matrix = [];
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const text = await file.text();
    matrix = text.replace(/^﻿/, "").split(/\r?\n/).filter((line) => line.trim()).map(parseCsvLine);
  } else {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = fixSheetDimensions(workbook.Sheets[workbook.SheetNames[0]]);
    matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" });
  }
  const rows = matrix
    .map((row) => (Array.isArray(row) ? row : [row]))
    .map((row) => row.map((cell) => (cell === undefined || cell === null ? "" : String(cell).trim())))
    .filter((row) => row.some((cell) => cell !== ""));
  if (!rows.length) return [];
  const columns = detectStockHeaderColumns(rows[0]);
  if (!columns) return [];
  return rows.slice(1).map((row) => {
    const ref = row[columns.refIdx] || "";
    if (!ref) return null;
    const designation = columns.designationIdx > -1 ? row[columns.designationIdx] || "" : "";
    const designation2 = columns.designation2Idx > -1 ? row[columns.designation2Idx] || "" : "";
    const qty = parseAmount(row[columns.qtyIdx]);
    const unit = columns.unitIdx > -1 ? row[columns.unitIdx] || "" : "";
    return { ref, designation, designation2, qty, unit };
  }).filter(Boolean);
}

async function handleAdminStockFile(file) {
  if (!file || adminStockImporting) return;
  adminStockImporting = true;
  if (adminStockStatus) adminStockStatus.textContent = "Lecture du fichier...";
  if (adminStockDropzone) adminStockDropzone.classList.add("is-dragover");
  try {
    const rows = await extractStockFileRows(file);
    if (!rows.length) {
      if (adminStockStatus) adminStockStatus.textContent = "Aucune ligne exploitable trouvée dans ce fichier (colonnes Artikel/Bezeichnung/Lagermenge attendues).";
      return;
    }
    if (adminStockStatus) adminStockStatus.textContent = `Import de ${rows.length} référence(s) en cours... (peut prendre jusqu'à une minute pour un fichier complet)`;
    let result;
    try {
      result = await postService({ action: "importStockExport", rows: JSON.stringify(rows), timeoutMs: 150000 });
    } catch (importError) {
      // Le traitement cote serveur continue meme si le client abandonne l'attente :
      // on verifie si l'import a quand meme abouti avant d'afficher une erreur.
      if (adminStockStatus) adminStockStatus.textContent = "Toujours en cours... verification du resultat.";
      await new Promise((resolve) => setTimeout(resolve, 2000));
      importRefreshPending.stock = true;
      const check = await postService({ action: "getStockComparatif", refresh: "1" }).catch(() => null);
      const checkDate = check?.lastDiff?.date;
      const today = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" })
        .format(new Date())
        .replace(/\./g, "/");
      if (checkDate === today) {
        result = check;
      } else {
        throw importError;
      }
    }
    importRefreshPending.stock = true;
    adminStockLastDiff = result.lastDiff || null;
    adminStockOpenHistoryRef = null;
    adminStockHistoryCache = {};
    if (adminStockStatus) {
      const s = adminStockLastDiff?.summary || {};
      adminStockStatus.textContent = `Stock mis à jour : ${formatNumber(s.nouveau || 0)} nouvelle(s), ${formatNumber(s.hausse || 0)} hausse(s), ${formatNumber(s.baisse || 0)} baisse(s), ${formatNumber(s.disparu || 0)} rupture(s) potentielle(s).`;
    }
    renderAdminStock();
  } catch (error) {
    if (adminStockStatus) adminStockStatus.textContent = error.message || "Import impossible. Vérifiez le fichier puis réessayez.";
  } finally {
    adminStockImporting = false;
    if (adminStockDropzone) adminStockDropzone.classList.remove("is-dragover");
  }
}

async function loadStockComparatif() {
  if (!adminStockBody) return;
  if (adminStockStatus) adminStockStatus.textContent = "Chargement du stock...";
  try {
    const result = await postService({ action: "getStockComparatif", ...refreshParam("stock") });
    adminStockLastDiff = result.lastDiff || null;
    adminStockLoaded = true;
    if (adminStockStatus) adminStockStatus.textContent = "";
  } catch (error) {
    if (adminStockStatus) adminStockStatus.textContent = error.message || "Stock indisponible pour le moment.";
  }
  renderAdminStock();
}

// References presentes au dernier import mais absentes du fichier de la
// semaine : affichees comme des lignes du tableau (filtre "Ruptures
// potentielles"), avec le dernier stock connu quand il est disponible.
function getAdminStockDisparuRows() {
  return (adminStockLastDiff?.disparus || []).map((item) => ({
    ref: item.ref || "",
    designation: item.designation || "",
    designation2: item.designation2 || "",
    qty: 0,
    previousQty: item.previousQty != null ? Number(item.previousQty) : null,
    unit: item.unit || "",
    status: "disparu",
  }));
}

function getAdminStockRows() {
  let rows = adminStockStatusFilter === "disparu"
    ? getAdminStockDisparuRows()
    : (adminStockLastDiff && Array.isArray(adminStockLastDiff.rows) ? adminStockLastDiff.rows.map((row) => ({ ...row })) : []);
  const query = normalize(adminStockSearch?.value || "");
  if (query) {
    rows = rows.filter((row) => normalize([row.ref, row.designation, row.designation2].filter(Boolean).join(" ")).includes(query));
  }
  if (adminStockStatusFilter) {
    rows = rows.filter((row) => row.status === adminStockStatusFilter);
  }
  const minRaw = adminStockQtyMin?.value;
  const maxRaw = adminStockQtyMax?.value;
  if (minRaw !== undefined && minRaw !== "") {
    const min = parseAmount(minRaw);
    rows = rows.filter((row) => (Number(row.qty) || 0) >= min);
  }
  if (maxRaw !== undefined && maxRaw !== "") {
    const max = parseAmount(maxRaw);
    rows = rows.filter((row) => (Number(row.qty) || 0) <= max);
  }
  if (adminStockSortField === "qty") {
    rows.sort((a, b) => {
      const diff = (Number(a.qty) || 0) - (Number(b.qty) || 0);
      return adminStockSortDirection === "desc" ? -diff : diff;
    });
  }
  return rows;
}

function setAdminStockSort(field) {
  if (adminStockSortField === field) {
    adminStockSortDirection = adminStockSortDirection === "asc" ? "desc" : "asc";
  } else {
    adminStockSortField = field;
    adminStockSortDirection = "asc";
  }
  renderAdminStock();
}

function setAdminStockStatusFilter(status) {
  adminStockStatusFilter = adminStockStatusFilter === status ? "" : status;
  renderAdminStock();
}

function renderAdminStockSummary() {
  const summary = adminStockLastDiff?.summary || {};
  if (adminStockCountTotal) adminStockCountTotal.textContent = formatNumber(summary.total || 0);
  if (adminStockCountNouveau) adminStockCountNouveau.textContent = formatNumber(summary.nouveau || 0);
  if (adminStockCountHausse) adminStockCountHausse.textContent = formatNumber(summary.hausse || 0);
  if (adminStockCountBaisse) adminStockCountBaisse.textContent = formatNumber(summary.baisse || 0);
  if (adminStockCountStable) adminStockCountStable.textContent = formatNumber(summary.stable || 0);
  if (adminStockCountDisparu) adminStockCountDisparu.textContent = formatNumber(summary.disparu || 0);
  if (adminStockLastImport) {
    adminStockLastImport.textContent = adminStockLastDiff
      ? `Dernier import : ${adminStockLastDiff.date}${adminStockLastDiff.previousDate ? ` (comparé au ${adminStockLastDiff.previousDate})` : " (premier import)"}`
      : "Aucun import pour le moment.";
  }
  adminStockSummary?.querySelectorAll("[data-admin-stock-filter]").forEach((button) => {
    const status = button.dataset.adminStockFilter;
    button.classList.toggle("is-active", Boolean(status) && status === adminStockStatusFilter);
  });
  if (adminStockStatusSelect) {
    adminStockStatusSelect.value = adminStockStatusFilter;
  }
  const disparus = adminStockLastDiff?.disparus || [];
  if (adminStockDisparusBox) {
    // Le detail est maintenant dans le tableau (clic sur "Ruptures potentielles").
    if (!disparus.length || adminStockStatusFilter === "disparu") {
      adminStockDisparusBox.classList.add("is-hidden");
      adminStockDisparusBox.innerHTML = "";
    } else {
      adminStockDisparusBox.classList.remove("is-hidden");
      const list = disparus.map((r) => escapeHtml(`${r.ref || ""} - ${r.designation || ""}`)).join(" • ");
      adminStockDisparusBox.innerHTML = `<div class="admin-purchase-meta"><p><strong>⚠️ ${disparus.length} référence(s) disparue(s) depuis le dernier import (rupture potentielle).</strong> <button type="button" class="ghost-button compact" data-admin-stock-show-disparus>Afficher la liste</button></p><p>${list}</p></div>`;
    }
  }
}

function renderAdminStockRows(rows) {
  if (!adminStockBody) return;
  if (!rows.length) {
    let message = "Chargement...";
    if (adminStockLoaded) {
      message = adminStockLastDiff
        ? (adminStockStatusFilter === "disparu" ? "Aucune rupture potentielle : toutes les références du dernier import sont encore présentes." : "Aucune référence ne correspond à ce filtre.")
        : "Déposez le fichier Artikel ci-dessus pour lancer le premier suivi.";
    }
    adminStockBody.innerHTML = `<tr><td colspan="7" class="admin-empty">${escapeHtml(message)}</td></tr>`;
    return;
  }
  adminStockBody.innerHTML = rows.map((row) => {
    const badgeClass = STOCK_STATUS_BADGE_CLASS[row.status] || "is-stable";
    const statusLabel = STOCK_STATUS_LABELS[row.status] || row.status || "-";
    const isOpen = adminStockOpenHistoryRef === row.ref;
    let historyHtml = "";
    if (isOpen) {
      const historyEntries = adminStockHistoryCache[row.ref];
      if (Array.isArray(historyEntries)) {
        historyHtml = historyEntries.length
          ? `<ul class="admin-rupture-history-list">${historyEntries.map((h) => `<li>${escapeHtml(h.date || "-")} : ${h.disparu ? "disparu (rupture potentielle)" : `stock ${formatNumber(h.qty || 0)}`}</li>`).join("")}</ul>`
          : `<p class="admin-empty">Aucun historique disponible.</p>`;
      } else {
        historyHtml = `<p class="admin-empty">Chargement de l'historique...</p>`;
      }
    }
    const mainRow = `
    <tr data-admin-stock-row="${escapeHtml(row.ref || "")}">
      <td><strong>${escapeHtml(row.ref || "-")}</strong></td>
      <td>${escapeHtml(row.designation || "-")}</td>
      <td>${escapeHtml(row.designation2 || "-")}</td>
      <td class="numeric">${row.status === "disparu" ? "<strong>Absente</strong>" : formatNumber(row.qty || 0)}${row.previousQty != null && row.previousQty !== row.qty ? `<small>était ${formatNumber(row.previousQty)}</small>` : ""}</td>
      <td>${escapeHtml(row.unit || "-")}</td>
      <td><span class="admin-purchase-badge ${badgeClass}">${escapeHtml(statusLabel)}</span></td>
      <td><button type="button" class="ghost-button compact" data-admin-stock-history-btn="${escapeHtml(row.ref || "")}">${isOpen ? "Masquer" : "Voir"}</button></td>
    </tr>`;
    const historyRow = isOpen ? `<tr class="admin-rupture-history-row"><td colspan="7">${historyHtml}</td></tr>` : "";
    return mainRow + historyRow;
  }).join("");
}

function renderAdminStock() {
  const rows = getAdminStockRows();
  if (adminStockCount) adminStockCount.textContent = `${formatNumber(rows.length)} référence${rows.length > 1 ? "s" : ""}`;
  renderAdminStockRows(rows);
  renderAdminStockSummary();
  document.querySelectorAll("[data-admin-stock-sort-icon]").forEach((icon) => {
    const field = icon.dataset.adminStockSortIcon;
    icon.classList.remove("is-asc", "is-desc");
    if (adminStockSortField === field) icon.classList.add(adminStockSortDirection === "desc" ? "is-desc" : "is-asc");
  });
  renderStockAlertsList();
  renderDirectionAlerts();
}

async function toggleAdminStockHistory(ref) {
  if (adminStockOpenHistoryRef === ref) {
    adminStockOpenHistoryRef = null;
    renderAdminStock();
    return;
  }
  adminStockOpenHistoryRef = ref;
  renderAdminStock();
  if (!adminStockHistoryCache[ref]) {
    try {
      const result = await postService({ action: "getStockHistory", ref, ...refreshParam("stock") });
      adminStockHistoryCache[ref] = Array.isArray(result.history) ? result.history : [];
    } catch (error) {
      adminStockHistoryCache[ref] = [];
    }
    if (adminStockOpenHistoryRef === ref) renderAdminStock();
  }
}

// ---- Alertes de stock (seuils par reference, surveilles sur le tableau de bord Direction) ----
// Stockees cote serveur (Apps Script) : partagees entre tous les postes.

let stockAlertThresholdsLoaded = false;

function backupStockAlertThresholds() {
  try { localStorage.setItem(stockAlertThresholdsStorageKey, JSON.stringify(stockAlertThresholds)); } catch (error) {}
}

async function loadStockAlertThresholds() {
  try {
    const result = await postService({ action: "getStockAlertThresholds" });
    stockAlertThresholds = Array.isArray(result.thresholds) ? result.thresholds : [];
    stockAlertThresholdsLoaded = true;
    backupStockAlertThresholds();
  } catch (error) {
    // Jamais de liste vide par defaut : on garde la derniere liste connue sur ce poste.
    if (!stockAlertThresholdsLoaded) {
      try {
        const backup = JSON.parse(localStorage.getItem(stockAlertThresholdsStorageKey) || "[]");
        if (Array.isArray(backup) && backup.length) stockAlertThresholds = backup;
      } catch (storageError) {}
    }
  }
}

// Envoie une seule modification (ajout/mise a jour ou retrait) : le serveur garde le reste
// de la liste intact, meme si ce poste n'avait pas reussi a la charger.
async function saveStockAlertChange(change) {
  try {
    const payload = { action: "saveStockAlertThresholds", op: change.op };
    if (change.op === "upsert") payload.item = JSON.stringify(change.item);
    else payload.ref = change.ref;
    // Compatibilite si Firebase n'est pas encore a jour : liste complete deja modifiee.
    if (stockAlertThresholdsLoaded) payload.thresholds = JSON.stringify(stockAlertThresholds);
    const result = await postService(payload);
    if (Array.isArray(result.thresholds)) {
      stockAlertThresholds = result.thresholds;
      stockAlertThresholdsLoaded = true;
      backupStockAlertThresholds();
      renderStockAlertsList();
      renderDirectionAlerts();
    }
    return true;
  } catch (error) {
    if (stockAlertStatus) stockAlertStatus.textContent = error.message || "Erreur : la sauvegarde n'a pas pu être synchronisée avec le serveur.";
    return false;
  }
}

function renderStockAlertSuggestions(query) {
  if (!stockAlertSuggestions) return;
  const cleanQuery = normalize(query.trim());
  stockAlertSuggestions.innerHTML = "";
  if (!cleanQuery) {
    stockAlertSuggestions.classList.remove("is-open");
    return;
  }
  const matches = products
    .filter((product) => normalize([product.ref, product.name, product.gencod].join(" ")).includes(cleanQuery))
    .slice(0, 10);
  if (!matches.length) {
    stockAlertSuggestions.classList.remove("is-open");
    return;
  }
  matches.forEach((product) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `<strong>${escapeHtml(product.ref)}</strong><span>${escapeHtml(product.name || "")}</span>`;
    button.addEventListener("click", () => {
      stockAlertSelectedProduct = product;
      if (stockAlertSearch) stockAlertSearch.value = `${product.ref} - ${product.name || ""}`;
      stockAlertSuggestions.classList.remove("is-open");
      stockAlertMinQty?.focus();
    });
    stockAlertSuggestions.appendChild(button);
  });
  stockAlertSuggestions.classList.add("is-open");
}

async function addStockAlertThreshold() {
  const minQty = parseAmount(stockAlertMinQty?.value);
  let ref = stockAlertSelectedProduct?.ref || "";
  let designation = stockAlertSelectedProduct?.name || "";
  if (!ref) {
    // Pas de suggestion cliquee : on tente de retrouver le produit a partir du texte tape.
    const typed = String(stockAlertSearch?.value || "").trim();
    const match = typed ? findProduct(typed) : null;
    if (match) {
      ref = match.ref;
      designation = match.name || "";
    }
  }
  if (!ref) {
    if (stockAlertStatus) stockAlertStatus.textContent = "Choisissez une référence dans la liste de suggestions.";
    return;
  }
  if (!minQty || minQty <= 0) {
    if (stockAlertStatus) stockAlertStatus.textContent = "Indiquez une quantité minimum supérieure à 0.";
    return;
  }
  const existingIndex = stockAlertThresholds.findIndex((item) => normalize(item.ref) === normalize(ref));
  if (existingIndex !== -1) {
    stockAlertThresholds[existingIndex] = { ref, designation, minQty };
  } else {
    stockAlertThresholds.push({ ref, designation, minQty });
  }
  stockAlertSelectedProduct = null;
  if (stockAlertSearch) stockAlertSearch.value = "";
  if (stockAlertMinQty) stockAlertMinQty.value = "";
  if (stockAlertStatus) stockAlertStatus.textContent = `Enregistrement en cours pour ${ref}…`;
  renderStockAlertsList();
  renderDirectionAlerts();
  const saved = await saveStockAlertChange({ op: "upsert", item: { ref, designation, minQty } });
  if (saved && stockAlertStatus && stockAlertStatus.textContent === `Enregistrement en cours pour ${ref}…`) {
    stockAlertStatus.textContent = `Surveillance enregistrée pour ${ref}.`;
  }
}

async function removeStockAlertThreshold(ref) {
  stockAlertThresholds = stockAlertThresholds.filter((item) => normalize(item.ref) !== normalize(ref));
  renderStockAlertsList();
  renderDirectionAlerts();
  await saveStockAlertChange({ op: "remove", ref });
}

// Quantite actuelle connue pour une reference, a partir du dernier import Stock (onglet Stock) ;
// null si le stock n'a pas encore ete charge ou si la reference n'y figure pas.
function getKnownStockQty(ref) {
  const rows = adminStockLastDiff?.rows;
  if (!Array.isArray(rows)) return null;
  const row = rows.find((item) => normalize(item.ref) === normalize(ref));
  return row ? Number(row.qty) || 0 : null;
}

function renderStockAlertsList() {
  if (!stockAlertsList) return;
  if (!stockAlertThresholds.length) {
    stockAlertsList.innerHTML = `<p class="admin-empty">Aucune référence surveillée pour le moment.</p>`;
    return;
  }
  stockAlertsList.innerHTML = stockAlertThresholds
    .map((item) => {
      const qty = getKnownStockQty(item.ref);
      let statusLabel = "Quantité inconnue";
      let statusClass = "is-stable";
      if (qty != null) {
        statusLabel = qty < item.minQty ? `En dessous du seuil (${formatNumber(qty)})` : `OK (${formatNumber(qty)})`;
        statusClass = qty < item.minQty ? "is-rupture" : "is-hausse";
      }
      return `
        <article class="stock-alert-row">
          <div>
            <strong>${escapeHtml(item.ref)}</strong>
            <span>${escapeHtml(item.designation || "")}</span>
            <small>Seuil : ${formatNumber(item.minQty)}</small>
          </div>
          <span class="admin-purchase-badge ${statusClass}">${escapeHtml(statusLabel)}</span>
          <button type="button" class="ghost-button compact" data-remove-stock-alert="${escapeHtml(item.ref)}">Retirer</button>
        </article>
      `;
    })
    .join("");
}

// Panneau "Alertes & relances" du tableau de bord Direction : ne montre que les references
// dont le stock connu est passe sous le seuil choisi. Charge le stock en tache de fond si besoin.
// Bloc "Notifications" du journal de bord (a cote du chiffre d'affaires) :
// references surveillees passees sous leur seuil de stock + relances de
// referencement (fiches et interlocuteurs) arrivees a echeance.
// (Ancien panneau "Alertes & relances" de l'onglet Direction, deplace ici.)
function formatNotificationDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(date.getTime()) ? isoDate : date.toLocaleDateString("fr-FR");
}

function isIsoDateDue(isoDate) {
  if (!isoDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  return !Number.isNaN(target.getTime()) && target.getTime() <= today.getTime();
}

function getAdminNotifications() {
  const notifications = [];
  if (stockAlertThresholds.length && adminStockLastDiff) {
    const disparus = new Set((adminStockLastDiff.disparus || []).map((item) => normalize(item.ref || "")));
    stockAlertThresholds.forEach((item) => {
      const gone = disparus.has(normalize(item.ref || ""));
      const qty = gone ? 0 : getKnownStockQty(item.ref);
      if (qty == null || qty >= item.minQty) return;
      notifications.push({
        kind: "stock",
        tab: "adminStock",
        label: "Stock",
        title: `${item.ref}${item.designation ? ` · ${item.designation}` : ""}`,
        detail: gone
          ? `Absente du dernier fichier stock (seuil ${formatNumber(item.minQty)}).`
          : `Stock ${formatNumber(qty)}, sous le seuil de ${formatNumber(item.minQty)}.`,
        sort: 0,
      });
    });
  }
  (centralesRecords || []).forEach((record) => {
    if (isIsoDateDue(record.relanceDate)) {
      notifications.push({
        kind: "relance",
        tab: "adminCentrales",
        label: "Relance",
        title: record.company || "Référencement",
        detail: `Relance prévue le ${formatNotificationDate(record.relanceDate)} : échéance atteinte.`,
        sort: 1,
        date: record.relanceDate,
      });
    }
    (Array.isArray(record.contacts) ? record.contacts : []).forEach((contact) => {
      if (!isIsoDateDue(contact.relanceDate)) return;
      notifications.push({
        kind: "relance",
        tab: "adminCentrales",
        label: "Relance",
        title: `${record.company || "Référencement"} · ${contact.name || "interlocuteur"}`,
        detail: `Relance prévue le ${formatNotificationDate(contact.relanceDate)} : échéance atteinte.`,
        sort: 1,
        date: contact.relanceDate,
      });
    });
  });
  return notifications.sort((a, b) => a.sort - b.sort || String(a.date || "").localeCompare(String(b.date || "")));
}

function renderAdminNotifications() {
  if (!adminNotificationsList || !adminNotificationsCount) return;
  if (!currentUser || currentUser.role !== "admin") return;
  // Donnees necessaires chargees a la demande (une seule fois).
  if (stockAlertThresholds.length && !adminStockLastDiff && !adminStockLoaded && !adminStockImporting) {
    loadStockComparatif().then(() => renderAdminNotifications());
  }
  if (!adminCentralesLoadedForNotifications) {
    adminCentralesLoadedForNotifications = true;
    loadCentralesData().then(() => renderAdminNotifications());
  }
  const notifications = getAdminNotifications();
  adminNotificationsCount.textContent = String(notifications.length);
  adminNotificationsCount.classList.toggle("is-zero", notifications.length === 0);
  if (!notifications.length) {
    adminNotificationsList.innerHTML = `<p class="admin-notifications-empty">Rien à signaler : aucun stock sous son seuil, aucune relance échue.</p>`;
    return;
  }
  adminNotificationsList.innerHTML = notifications.map((item) => `
    <button type="button" class="admin-notification is-${item.kind}" data-admin-notification-tab="${escapeHtml(item.tab)}">
      <span class="admin-notification-pill">${escapeHtml(item.label)}</span>
      <strong>${escapeHtml(item.title)}</strong>
      <small>${escapeHtml(item.detail)}</small>
    </button>
  `).join("");
}

// Conserve pour les appels existants (seuils de stock, imports...).
function renderDirectionAlerts() {
  renderAdminNotifications();
}

// ---- Rappel prospection : affiche une seule fois par commercial (jamais aux admins), a la connexion. ----
// Stocke cote serveur (Apps Script) : partage entre tous les postes.
let prospectionReminderSeenIdsCache = null;

async function getProspectionReminderSeenIds() {
  if (prospectionReminderSeenIdsCache) return prospectionReminderSeenIdsCache;
  try {
    const result = await postService({ action: "getProspectionReminderSeen" });
    // Le serveur repond "seen: true/false" pour l'utilisateur connecte (et non
    // une liste d'identifiants) : avant, le rappel reapparaissait a chaque connexion.
    if (Array.isArray(result.seen)) prospectionReminderSeenIdsCache = result.seen;
    else prospectionReminderSeenIdsCache = result.seen && currentUser ? [currentUser.id] : [];
  } catch (error) {
    prospectionReminderSeenIdsCache = [];
  }
  return prospectionReminderSeenIdsCache;
}

async function maybeShowProspectionReminder() {
  if (!currentUser || currentUser.role === "admin" || !prospectionReminderModal) return;
  const seenIds = await getProspectionReminderSeenIds();
  if (seenIds.includes(currentUser.id)) return;
  prospectionReminderModal.classList.remove("is-hidden");
}

async function dismissProspectionReminder() {
  if (!currentUser || !prospectionReminderModal) return;
  prospectionReminderModal.classList.add("is-hidden");
  const seenIds = await getProspectionReminderSeenIds();
  if (!seenIds.includes(currentUser.id)) {
    seenIds.push(currentUser.id);
    prospectionReminderSeenIdsCache = seenIds;
    try {
      await postService({ action: "markProspectionReminderSeen" });
    } catch (error) {
      // Best effort : si l'appel echoue, le rappel pourra reapparaitre a la prochaine connexion.
    }
  }
}

function sanitizeDownloadName(value) {
  return String(value || "prix-nets")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "prix-nets";
}

function downloadBase64File(base64, mimeType, fileName) {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = binary.charCodeAt(index);
  const blob = new Blob([bytes], { type: mimeType || "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "prix-nets.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function downloadAdminPrenetPdf() {
  const rows = getAdminPrenetRows();
  if (!selectedAdminPrenetClient) {
    if (adminPrenetSendStatus) adminPrenetSendStatus.textContent = "Selectionnez d'abord un client.";
    return;
  }
  if (!rows.length) {
    if (adminPrenetSendStatus) adminPrenetSendStatus.textContent = "Aucune ligne a telecharger.";
    return;
  }
  const commercial = getAdminCommercialForPrenetClient(selectedAdminPrenetClient);
  if (adminPrenetDownload) adminPrenetDownload.disabled = true;
  if (adminPrenetSendStatus) {
    adminPrenetSendStatus.dataset.keepMessage = "1";
    setAdminPrenetStatus("Préparation du PDF…", "pending");
  }
  try {
    const result = await postService({
      action: "buildAdminPrenetPricesPdf",
      client: JSON.stringify({
        name: selectedAdminPrenetClient.name || "",
        code: selectedAdminPrenetClient.code || "",
        sector: normalizeStatsSector(selectedAdminPrenetClient.sector || "") || selectedAdminPrenetClient.sector || "",
        commercial: commercial?.name || "",
        address: formatAdminPrenetClientAddress(selectedAdminPrenetClient),
      }),
      rows: JSON.stringify(rows),
    });
    if (!result.data) throw new Error("PDF indisponible.");
    downloadBase64File(result.data, result.mimeType || "application/pdf", result.fileName || "prix-nets.pdf");
    if (adminPrenetSendStatus) setAdminPrenetStatus("✓ " + (result.message || "PDF téléchargé."), "success");
  } catch (error) {
    if (adminPrenetSendStatus) setAdminPrenetStatus(error.message || "Téléchargement impossible.", "error");
  } finally {
    if (adminPrenetDownload) adminPrenetDownload.disabled = false;
    if (adminPrenetSendStatus) delete adminPrenetSendStatus.dataset.keepMessage;
  }
}

function setAdminPrenetStatus(message, state) {
  if (!adminPrenetSendStatus) return;
  adminPrenetSendStatus.textContent = message || "";
  if (state && message) adminPrenetSendStatus.dataset.state = state;
  else delete adminPrenetSendStatus.dataset.state;
}

async function sendAdminPrenetPrices() {
  const rows = getAdminPrenetRows();
  const recipient = String(adminPrenetEmail?.value || "").trim().toLowerCase();
  if (!selectedAdminPrenetClient) {
    if (adminPrenetSendStatus) setAdminPrenetStatus("Sélectionnez d'abord un client.", "error");
    return;
  }
  if (!rows.length) {
    if (adminPrenetSendStatus) setAdminPrenetStatus("Aucune ligne à envoyer.", "error");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    if (adminPrenetSendStatus) setAdminPrenetStatus("Adresse e-mail invalide.", "error");
    adminPrenetEmail?.focus();
    return;
  }
  const commercial = getAdminCommercialForPrenetClient(selectedAdminPrenetClient);
  if (adminPrenetSend) { adminPrenetSend.disabled = true; adminPrenetSend.textContent = "Envoi en cours…"; }
  if (adminPrenetSendStatus) {
    adminPrenetSendStatus.dataset.keepMessage = "1";
    setAdminPrenetStatus("Envoi du PDF en cours… Google prépare le PDF, cela peut prendre jusqu'à une minute. Ne fermez pas la page.", "pending");
  }
  try {
    const result = await postService({
      action: "sendAdminPrenetPrices",
      recipient,
      client: JSON.stringify({
        name: selectedAdminPrenetClient.name || "",
        code: selectedAdminPrenetClient.code || "",
        sector: normalizeStatsSector(selectedAdminPrenetClient.sector || "") || selectedAdminPrenetClient.sector || "",
        commercial: commercial?.name || "",
        address: formatAdminPrenetClientAddress(selectedAdminPrenetClient),
      }),
      rows: JSON.stringify(rows),
    });
    if (adminPrenetSendStatus) setAdminPrenetStatus(`✓ E-mail envoyé à ${recipient}`, "success");
  } catch (error) {
    if (adminPrenetSendStatus) setAdminPrenetStatus((error.message || "Envoi impossible.") + (/temps|invalide|Connexion/i.test(error.message || "") ? " Vérifiez la boîte de réception avant de renvoyer : l'e-mail a peut-être quand même été envoyé." : ""), "error");
  } finally {
    if (adminPrenetSend) { adminPrenetSend.disabled = false; adminPrenetSend.textContent = "Envoyer"; }
    if (adminPrenetSendStatus) delete adminPrenetSendStatus.dataset.keepMessage;
  }
}

function findStatsClient(row) {
  const rowCode = normalize(row.clientCode || row.codeClient || row.code || "");
  const rowName = normalize(row.clientName || row.client || row.nomClient || "");
  return allClients.find((client) => {
    if (rowCode && normalize(client.code) === rowCode) return true;
    return rowName && normalize(client.name) === rowName;
  });
}

function normalizeStatsSector(value) {
  const base = normalize(value || "");
  if (base.includes("purecrea") || base.includes("purcrea")) return "Purecrea";
  if (base.includes("belgique")) return "Belgique";
  const clean = base.replace(/^secteur\s*/, "").replace(/^0+/, "");
  if (!clean) return "";
  if (clean.endsWith("a")) return `Secteur ${clean.slice(0, -1).toUpperCase()}A`;
  return `Secteur ${clean.toUpperCase()}`;
}

function getStatsDepartment(client) {
  const zip = String(client?.deliveryZip || client?.billingZip || "").replace(/\D/g, "");
  if (!zip) return "Autres";
  if (zip.length === 4) return zip.slice(0, 1);
  return zip.slice(0, 2);
}

function formatSignedCurrency(value) {
  const amount = Number(value) || 0;
  return `${amount >= 0 ? "+" : "-"}${formatter.format(Math.abs(amount))}`;
}

function formatSignedPercent(value) {
  const amount = Number(value) || 0;
  return `${amount >= 0 ? "+" : "-"}${Math.abs(amount).toFixed(1).replace(".", ",")}%`;
}

function monthNameFromObjectiveLabel(label) {
  return String(label || "mois").replace(/\s+20\d{2}\b/g, "").trim() || "mois";
}

function buildComparisonNote(current, target, suffix) {
  const diff = Number(current || 0) - Number(target || 0);
  const pct = target ? (diff / Number(target || 0)) * 100 : 0;
  const sign = diff >= 0 ? "+" : "";
  return `${sign}${formatter.format(diff)} - ${sign}${pct.toFixed(1).replace(".", ",")}% ${suffix || ""}`.trim();
}

function buildGoal(label, current, target, options = {}) {
  const diff = Number(current || 0) - Number(target || 0);
  const percent = target ? (Number(current || 0) / Number(target || 0)) * 100 : 0;
  const remaining = Math.max(0, Number(target || 0) - Number(current || 0));
  const sign = diff >= 0 ? "+" : "";
  return {
    label,
    current,
    target,
    percent: typeof options.percent === "number" ? options.percent : percent,
    format: options.format || "currency",
    valueLabel: options.valueLabel || `${formatter.format(Number(current) || 0)} / ${formatter.format(Number(target) || 0)}`,
    note: options.note || `${sign}${formatter.format(diff)} · ${sign}${percent.toFixed(1).replace(".", ",")}%`,
    remaining,
  };
}

function getFallbackStatsForSector(sector) {
  if (localStatsData.bySector?.[sector]) return localStatsData.bySector[sector];
  if (normalizeStatsSector(sector) === "Secteur 9" && localStatsData.default) return localStatsData.default;
  return {};
}

function buildStatsForSector(sector, rows, sourceInfo, fallbackStats = {}) {
  const clientTotals = new Map();
  const departmentTotals = new Map();
  let totalRevenue = 0;
  let totalObjective = 0;
  let totalPrevious = 0;
  let totalPreviousMonth = 0;

  rows.forEach((row) => {
    const client = row.__client || findStatsClient(row);
    const revenue = Number(row.revenue) || 0;
    const objective = Number(row.objective) || 0;
    const previous = Number(row.previousRevenue) || 0;
    const previousMonth = Number(row.previousMonthRevenue) || 0;
    totalRevenue += revenue;
    totalObjective += objective;
    totalPrevious += previous;
    totalPreviousMonth += previousMonth;
    const code = client?.code || row.clientCode || row.id;
    const existing = clientTotals.get(code) || {
      code,
      name: client?.name || row.clientName || "Client",
      revenue: 0,
    };
    existing.revenue += revenue;
    clientTotals.set(code, existing);
    const department = getStatsDepartment(client);
    departmentTotals.set(department, (departmentTotals.get(department) || 0) + revenue);
  });

  const topClients = [...clientTotals.values()].filter((client) => client.revenue > 0).sort((a, b) => b.revenue - a.revenue);
  const values = topClients.map((client) => client.revenue).sort((a, b) => a - b);
  const median = values.length ? values[Math.floor(values.length / 2)] : 0;
  const goals = [];
  const monthlyObjective = Number(sourceInfo.monthlyObjectives?.[sector]) || 0;
  const sectorRevenueFromSummary = Number(sourceInfo.sectorRevenue?.[sector]) || 0;
  if (sectorRevenueFromSummary > 0) {
    totalRevenue = sectorRevenueFromSummary;
  }
  const ytdObjective = Number(sourceInfo.ytdObjectives?.[sector]) || 0;
  const annualObjective = Number(sourceInfo.annualObjectives?.[sector]) || 0;
  const realizedYtdFromForecast = Number(sourceInfo.realizedYtd?.[sector]) || 0;
  const realizedYtdBeforeMonth = Number(sourceInfo.realizedYtdBeforeMonth?.[sector]) || 0;
  const previousYtdFromForecast = Number(sourceInfo.previousYtd?.[sector]) || 0;
  const previousMonthFromForecast = Number(sourceInfo.previousMonthly?.[sector]) || 0;
  const objectiveTarget = monthlyObjective || totalObjective;
  const objectiveRemaining = Math.max(0, objectiveTarget - totalRevenue);
  const objectivePercent = objectiveTarget > 0 ? (totalRevenue / objectiveTarget) * 100 : 0;
  const objectiveMonthLabel = sourceInfo.objectiveMonthLabel || "mois";
  const monthName = monthNameFromObjectiveLabel(objectiveMonthLabel);
  const monthTitle = `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)}`;
  const cumulativeLabel = `janvier-${monthName}`;
  const ytdWithCurrentMonth = realizedYtdBeforeMonth > 0 ? realizedYtdBeforeMonth + totalRevenue : 0;
  const projectionValue = Math.max(totalObjective, ytdWithCurrentMonth, realizedYtdFromForecast, totalRevenue);
  const previousYtdValue = totalPrevious > 0 ? totalPrevious : previousYtdFromForecast;
  const previousMonthValue = totalPreviousMonth > 0 ? totalPreviousMonth : previousMonthFromForecast;

  if (ytdObjective > 0 || projectionValue > 0) {
    goals.push(buildGoal(`Projection ${cumulativeLabel}`, projectionValue, ytdObjective, {
      note: ytdObjective > 0 ? buildComparisonNote(projectionValue, ytdObjective, "vs objectif") : "Objectif cumule absent du fichier previsionnel.",
    }));
  }
  if (previousYtdValue > 0) {
    goals.push(buildGoal(`Comparaison N-1 ${cumulativeLabel}`, projectionValue, previousYtdValue, {
      note: buildComparisonNote(projectionValue, previousYtdValue, totalPrevious > 0 ? "vs 2025" : "vs réalisé prévisionnel"),
    }));
  } else {
    goals.push(buildGoal(`Comparaison N-1 ${cumulativeLabel}`, 0, 0, {
      percent: 0,
      valueLabel: "Donnee N-1 absente",
      note: "Le fichier CA et le fichier Previsionnel ne contiennent pas de N-1 cumule exploitable.",
    }));
  }
  if (monthlyObjective > 0) {
    goals.push(buildGoal(`Previsionnel ${monthName}`, totalRevenue, monthlyObjective, {
      note: buildComparisonNote(totalRevenue, monthlyObjective, "vs objectif"),
    }));
  } else if (totalRevenue > 0) {
    goals.push(buildGoal(`Previsionnel ${monthName}`, totalRevenue, 0, {
      percent: 0,
      valueLabel: "Objectif mois absent",
      note: "Ajoute le mois dans le fichier Previsionnel 2026 pour afficher l objectif.",
    }));
  }
  if (previousMonthValue > 0) {
    goals.push(buildGoal(`${monthTitle} vs N-1`, totalRevenue, previousMonthValue, {
      note: buildComparisonNote(totalRevenue, previousMonthValue, totalPreviousMonth > 0 ? "vs 2025" : "vs réalisé prévisionnel"),
    }));
  } else {
    goals.push(buildGoal(`${monthTitle} vs N-1`, 0, 0, {
      percent: 0,
      valueLabel: "Donnee N-1 mois absente",
      note: "Il faut un réalisé N-1 du mois dans le fichier CA ou dans le fichier Previsionnel.",
    }));
  }
  const safeGoals = goals.length
    ? goals
    : (Array.isArray(fallbackStats.goals) ? fallbackStats.goals.map((goal) => ({
        ...goal,
        note: goal.note ? `${goal.note} · référence prévisionnelle` : "Référence prévisionnelle",
      })) : []);

  return {
    updatedAt: sourceInfo.updatedAt || "Drive",
    periodLabel: `CA depuis le début du mois · ${sector} · ${sourceInfo.sourceFile || "fichier Drive"}`,
    kpis: {
      revenue: totalRevenue,
      clients: topClients.length,
      monthlyObjective,
      ytdObjective,
      annualObjective,
      objectiveRemaining,
      objectivePercent,
      objectiveMonthLabel: sourceInfo.objectiveMonthLabel || "mois",
      averageClient: topClients.length ? totalRevenue / topClients.length : 0,
      medianClient: median,
      revenueNote: "CA fichier Drive",
      clientsNote: monthlyObjective > 0
        ? `${Math.min(999, Math.max(0, objectivePercent)).toFixed(1).replace(".", ",")}% atteint · reste ${formatter.format(objectiveRemaining)}`
        : `${topClients.length} client${topClients.length > 1 ? "s" : ""} avec CA`,
      averageNote: `Médiane : ${formatter.format(median)}`,
    },
    salesTrend: [...departmentTotals.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8),
    goals: safeGoals,
    allClientsStats: topClients,
    topClients: topClients.slice(0, 8),
  };
}

function buildDashboardStatsFromRows(rows, sourceInfo) {
  const grouped = {};
  (rows || []).forEach((row) => {
    const client = findStatsClient(row);
    const sector = normalizeStatsSector(row.sector) || client?.sector || "";
    if (!sector) return;
    if (!grouped[sector]) grouped[sector] = [];
    grouped[sector].push({ ...row, __client: client });
  });

  const bySector = {};
  Object.keys(grouped).forEach((sector) => {
    bySector[sector] = buildStatsForSector(sector, grouped[sector], sourceInfo, getFallbackStatsForSector(sector));
  });
  Object.keys(sourceInfo.sectorRevenue || {}).forEach((sector) => {
    const normalizedSector = normalizeStatsSector(sector);
    if (!normalizedSector || bySector[normalizedSector]) return;
    bySector[normalizedSector] = buildStatsForSector(normalizedSector, [], sourceInfo, getFallbackStatsForSector(normalizedSector));
  });
  [
    sourceInfo.monthlyObjectives || {},
    sourceInfo.ytdObjectives || {},
    sourceInfo.annualObjectives || {},
    sourceInfo.realizedYtd || {},
    sourceInfo.previousYtd || {},
  ].forEach((map) => {
    Object.keys(map).forEach((sector) => {
      const normalizedSector = normalizeStatsSector(sector);
      if (!normalizedSector || bySector[normalizedSector]) return;
      bySector[normalizedSector] = buildStatsForSector(normalizedSector, [], sourceInfo, getFallbackStatsForSector(normalizedSector));
    });
  });

  return {
    bySector,
    default: bySector["Secteur 9"] || Object.values(bySector)[0] || localStatsData.default || {},
    sourceFile: sourceInfo.sourceFile || "",
    updatedAt: sourceInfo.updatedAt || "",
    sectorRevenue: sourceInfo.sectorRevenue || {},
  };
}

async function loadDashboardStatsFromDrive(options = {}) {
  if (!currentSessionToken) return;
  if (isLocalAdminSession()) {
    if (!dashboardStatsOverride) restoreDashboardStatsCache();
    if (currentUser?.role === "admin") {
      if (checkingStatus) checkingStatus.textContent = "Mode admin local";
      renderAdminChecking();
      renderAdminDashboard();
    }
    return;
  }
  // Ne vide jamais la derniere bonne lecture avant d'avoir une reponse Drive valide.
  // Ainsi, si le reseau est lent ou absent, l'accueil garde les derniers chiffres fiables.
  if (dashboardStatsLoadPromise) {
    if (currentUser?.role === "admin") {
      if (checkingStatus) checkingStatus.textContent = "Actualisation Drive…";
      if (adminCheckingBody && !dashboardStatsOverride) {
        adminCheckingBody.innerHTML = '<tr><td colspan="8" class="admin-empty">Chargement des statistiques Drive en cours…</td></tr>';
      }
    }
    return dashboardStatsLoadPromise;
  }
  dashboardStatsLoading = true;
  const dashboardUpdatedEl = document.querySelector("#dashboardUpdatedAt");
  const previousUpdatedAt = dashboardUpdatedEl?.textContent || "";
  if (currentUser?.role === "admin") {
    if (checkingStatus) checkingStatus.textContent = "Actualisation Drive…";
    if (adminCheckingBody && !dashboardStatsOverride) {
      adminCheckingBody.innerHTML = '<tr><td colspan="8" class="admin-empty">Chargement des statistiques Drive en cours…</td></tr>';
    }
  } else {
    if (dashboardUpdatedEl) dashboardUpdatedEl.textContent = "Actualisation Drive…";
  }
  dashboardStatsLoadPromise = (async () => {
  try {
    const result = await postService({ action: "getDashboardStats", token: currentSessionToken, ...(options.force ? { refresh: "1" } : {}) });
    // Garde-fou : sous forte charge, une lecture Drive concurrente peut renvoyer une liste de
    // lignes vide ou anormalement courte (fichier en cours d'ecriture, lecture partielle...).
    // Si on avait deja de bonnes donnees affichees, on ne les remplace jamais par ce resultat
    // suspect (ce qui affichait des "0" partout malgre un statut "Synchronise") : on garde
    // l'ancien override et on retentera au prochain rafraichissement.
    const incomingRows = Array.isArray(result.rows) ? result.rows : [];
    rememberMonthClientRevenue(incomingRows, result);
    if (incomingRows.length === 0 && dashboardStatsOverride && Object.keys(dashboardStatsOverride.bySector || {}).length) {
      if (currentUser?.role === "admin") {
        renderAdminChecking();
      } else {
        renderDashboardSectorSwitch(currentUser);
        renderDashboard(currentUser);
      }
      return;
    }
    dashboardStatsOverride = buildDashboardStatsFromRows(incomingRows, {
      updatedAt: result.updatedAt,
      sourceFile: result.sourceFile,
      sectorRevenue: result.sectorRevenue || {},
      monthlyObjectives: result.monthlyObjectives || {},
      ytdObjectives: result.ytdObjectives || {},
      annualObjectives: result.annualObjectives || {},
      realizedMonthly: result.realizedMonthly || {},
      realizedYtd: result.realizedYtd || {},
      realizedYtdBeforeMonth: result.realizedYtdBeforeMonth || {},
      realizedAnnual: result.realizedAnnual || {},
      previousMonthly: result.previousMonthly || {},
      previousYtd: result.previousYtd || {},
      previousAnnual: result.previousAnnual || {},
      objectiveMonthLabel: result.objectiveMonthLabel || "",
      objectiveMonthKey: result.objectiveMonthKey || "",
    });
    saveDashboardStatsCache();
    if (currentUser?.role === "admin") {
      renderAdminChecking();
    } else {
      renderDashboardSectorSwitch(currentUser);
      renderDashboard(currentUser);
    }
  } catch (error) {
    if (isSessionError(error)) {
      expireCurrentSession(currentUser?.role === "admin"
        ? "Votre session admin a expiré. Reconnectez-vous pour charger les statistiques."
        : "Votre session a expiré. Reconnectez-vous pour actualiser les statistiques.");
      return;
    }
    const hasCachedFallback = restoreDashboardStatsCache();
    if (currentUser?.role === "admin") {
      if (hasCachedFallback) {
        renderAdminChecking();
      } else {
        renderAdminCheckingError();
      }
    } else if (hasCachedFallback) {
      renderDashboardSectorSwitch(currentUser);
      renderDashboard(currentUser);
    } else if (dashboardUpdatedEl) {
      dashboardUpdatedEl.textContent = previousUpdatedAt || "Dernières données enregistrées";
    }
  } finally {
    dashboardStatsLoading = false;
    dashboardStatsLoadPromise = null;
  }
  })();
  return dashboardStatsLoadPromise;
}

async function refreshDashboardDataFromDrive() {
  if (!currentSessionToken) return;
  if (!refreshDashboardData) {
    await loadDashboardStatsFromDrive({ force: true });
    return;
  }
  const previousLabel = refreshDashboardData.textContent || "Actualiser les données";
  refreshDashboardData.disabled = true;
  refreshDashboardData.textContent = "Actualisation…";
  try {
    await loadDashboardStatsFromDrive({ force: true });
  } finally {
    refreshDashboardData.disabled = false;
    refreshDashboardData.textContent = previousLabel;
  }
}

async function loadClientArticleStatsFromDrive({ throwOnError = false, force = false } = {}) {
  if (!currentSessionToken) return;
  if (!force && clientArticleStats360?.available && Object.keys(clientArticleStats360.byClient || {}).length) return true;
  if (clientArticleStatsLoadPromise) {
    try {
      return await clientArticleStatsLoadPromise;
    } catch (error) {
      if (throwOnError) throw error;
      return false;
    }
  }
  if (statsSourceBadge) statsSourceBadge.textContent = "Chargement Drive…";
  clientArticleStatsLoadError = "";
  const requestedToken = currentSessionToken;
  clientArticleStatsLoadPromise = (async () => {
    const result = await postService({ action: "getClientArticleStats", token: requestedToken });
    if (!currentSessionToken || requestedToken !== currentSessionToken) throw new Error("La session a changé pendant le chargement.");
    clientArticleStats360 = result.clientArticleStats || { available: false, sourceFile: "", updatedAt: "", byClient: {} };
    if (!clientArticleStats360.available) {
      throw new Error(clientArticleStats360.message || "Les statistiques clients ne sont pas disponibles dans Drive.");
    }
    if (!Object.keys(clientArticleStats360.byClient || {}).length) {
      throw new Error("Le fichier de statistiques est accessible, mais aucune donnée client n'a été reconnue.");
    }
    commercialStatsRowsCache = null;
    if (selectedClient360) selectClient360(selectedClient360);
    renderCommercialStats();
    return true;
  })();
  try {
    return await clientArticleStatsLoadPromise;
  } catch (error) {
    // On garde la derniere version chargee pour ne pas bloquer le terrain.
    if (clientArticleStats360?.available && Object.keys(clientArticleStats360.byClient || {}).length) {
      commercialStatsRowsCache = null;
      renderCommercialStats();
      if (statsSourceBadge) statsSourceBadge.textContent = "Dernières données synchronisées";
      return true;
    }
    clientArticleStatsLoadError = error?.message || "Chargement impossible.";
    if (throwOnError) throw error;
    return false;
  } finally {
    clientArticleStatsLoadPromise = null;
    if (statsView && !statsView.classList.contains("is-hidden")) renderCommercialStats();
  }
}

function getDashboardStats(user) {
  const stats = dashboardStatsOverride || localStatsData || {};
  if (activeDashboardSector === "total-3-5a") {
    return stats.byUser?.[user.id] || buildCombinedDashboardStats(["Secteur 3", "Secteur 5A"], stats);
  }
  if (activeDashboardSector && stats.bySector?.[activeDashboardSector]) return stats.bySector[activeDashboardSector];
  if (stats.byUser?.[user.id]) return stats.byUser[user.id];
  if (user.id === "flo") return stats.default || {};
  return {
    updatedAt: "À venir",
    periodLabel: `Les statistiques ${user.sectors.join(" + ")} seront affichées dès leur import.`,
    kpis: { revenue: 0, clients: visibleClients.length, averageClient: 0 },
    salesTrend: [],
    goals: [],
    topClients: [],
  };
}

function buildCombinedDashboardStats(sectors, stats) {
  const sectorStats = sectors.map((sector) => stats.bySector?.[sector]).filter(Boolean);
  if (!sectorStats.length) return {};
  const revenue = sectorStats.reduce((sum, item) => sum + (Number(item.kpis?.revenue) || 0), 0);
  const monthlyObjective = sectorStats.reduce((sum, item) => sum + (Number(item.kpis?.monthlyObjective) || 0), 0);
  const clients = sectorStats.reduce((sum, item) => sum + (Number(item.kpis?.clients) || 0), 0);
  return {
    updatedAt: sectorStats[0].updatedAt || "En attente",
    periodLabel: `Total secteurs ${sectors.join(" + ")}`,
    kpis: {
      revenue,
      monthlyObjective,
      objectiveRemaining: Math.max(0, monthlyObjective - revenue),
      objectivePercent: monthlyObjective ? Math.round((revenue / monthlyObjective) * 100) : 0,
      averageClient: clients ? revenue / clients : 0,
      revenueNote: `Total ${sectors.join(" + ")}`,
      clientsNote: "Objectif cumulé",
      averageNote: "Moyenne cumulée",
    },
    salesTrend: sectorStats.flatMap((item) => item.salesTrend || []),
    goals: sectorStats.flatMap((item) => item.goals || []),
    topClients: sectorStats.flatMap((item) => item.topClients || []).sort((a, b) => (Number(b.revenue) || 0) - (Number(a.revenue) || 0)).slice(0, 12),
  };
}

function renderDashboardSectorSwitch(user) {
  const sectors = user.sectors || [];
  const hasPierreTotal = sectors.some((sector) => normalizeStatsSector(sector) === "Secteur 3") && sectors.some((sector) => normalizeStatsSector(sector) === "Secteur 5A");
  dashboardSectorSwitch.innerHTML = "";
  dashboardSectorSwitch.classList.toggle("is-hidden", sectors.length < 2 && !hasPierreTotal);
  if (sectors.length < 2 && !hasPierreTotal) return;

  sectors.forEach((sector) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `dashboard-sector-button${sector === activeDashboardSector ? " is-active" : ""}`;
    button.textContent = sector;
    button.addEventListener("click", () => {
      activeDashboardSector = sector;
      renderDashboardSectorSwitch(user);
      renderDashboard(user);
    });
    dashboardSectorSwitch.appendChild(button);
  });
  if (hasPierreTotal) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `dashboard-sector-button dashboard-sector-total${activeDashboardSector === "total-3-5a" ? " is-active" : ""}`;
    button.textContent = "Total secteurs 3 + 5A";
    button.addEventListener("click", () => {
      activeDashboardSector = "total-3-5a";
      renderDashboardSectorSwitch(user);
      renderDashboard(user);
    });
    dashboardSectorSwitch.appendChild(button);
  }
}

function formatNumber(value) {
  return new Intl.NumberFormat("fr-FR").format(Number(value) || 0);
}

function renderDashboard(user) {
  const stats = getDashboardStats(user);
  const kpis = stats.kpis || {};
  const trend = Array.isArray(stats.salesTrend) ? stats.salesTrend : [];
  const goals = Array.isArray(stats.goals) ? stats.goals : [];
  const topClients = Array.isArray(stats.topClients) ? stats.topClients : [];

  document.querySelector("#dashboardUpdatedAt").textContent = stats.updatedAt || "En attente";
  document.querySelector("#dashboardPeriod").textContent = stats.periodLabel || "Vue synthétique de votre activité commerciale.";
  document.querySelector("#metricOrders").previousElementSibling.textContent = "CA réalisé";
  document.querySelector("#metricOrders").textContent = formatter.format(Number(kpis.revenue) || 0);
  const monthlyObjective = Number(kpis.monthlyObjective) || 0;
  const objectivePercent = Number(kpis.objectivePercent) || 0;
  const objectiveRemaining = Number(kpis.objectiveRemaining) || 0;
  document.querySelector("#metricRevenue").previousElementSibling.textContent = monthlyObjective ? `Objectif ${kpis.objectiveMonthLabel || "mois"}` : "Objectif mois";
  document.querySelector("#metricRevenue").textContent = monthlyObjective ? formatter.format(monthlyObjective) : "--";
  document.querySelector("#metricClients").textContent = formatter.format(Number(kpis.averageClient) || 0);
  document.querySelector("#metricOrdersNote").textContent = kpis.revenueNote || "Secteur du commercial";
  document.querySelector("#metricRevenueNote").textContent = kpis.clientsNote || "Clients avec CA prévisionnel";
  document.querySelector("#metricClientsNote").textContent = kpis.averageNote || "Valeur moyenne du portefeuille";
  document.querySelector("#metricRevenueNote").textContent = monthlyObjective
    ? `${Math.max(0, objectivePercent).toFixed(1).replace(".", ",")}% atteint · reste ${formatter.format(objectiveRemaining)}`
    : (kpis.clientsNote || "Objectif mensuel non trouvé");

  const maxTrend = Math.max(...trend.map((item) => Number(item.value) || 0), 1);
  document.querySelector("#trendTotal").textContent = trend.length
    ? formatter.format(trend.reduce((sum, item) => sum + (Number(item.value) || 0), 0))
    : "Aucune donnée";
  document.querySelector("#salesChart").innerHTML = trend.length
    ? trend.map((item) => {
        const value = Number(item.value) || 0;
        const height = Math.max((value / maxTrend) * 100, value > 0 ? 6 : 0);
        const label = item.label || "-";
        const amount = formatter.format(value);
        return `<div class="chart-column" title="${escapeHtml(label)} : ${escapeHtml(amount)}"><span class="chart-value">${escapeHtml(amount)}</span><div class="chart-bar-track"><div class="chart-bar" style="height:${height}%"></div></div><strong>${escapeHtml(label)}</strong></div>`;
      }).join("")
    : '<div class="dashboard-empty">Aucune donnée géographique.</div>';

  document.querySelector("#goalList").innerHTML = goals.length
    ? goals.map((goal) => {
        const current = Number(goal.current) || 0;
        const target = Number(goal.target) || 0;
        const percent = typeof goal.percent === "number" ? Math.min(Math.max(goal.percent, 0), 100) : (target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0);
        const displayCurrent = goal.format === "currency" ? formatter.format(current) : formatNumber(current);
        const displayTarget = goal.format === "currency" ? formatter.format(target) : formatNumber(target);
        const valueBlock = goal.valueLabel
          ? `<div class="goal-value-status">${escapeHtml(goal.valueLabel)}</div>`
          : `<div class="goal-values"><span><small>Actuel</small><b>${escapeHtml(displayCurrent)}</b></span><span><small>Référence</small><b>${escapeHtml(displayTarget)}</b></span></div>`;
        return `<div class="goal-item"><div class="goal-head"><strong>${escapeHtml(goal.label || "Indicateur")}</strong>${valueBlock}</div><div class="goal-track"><span style="width:${percent}%"></span></div><small class="goal-note">${escapeHtml(goal.note || `${percent}% du CA total`)}</small></div>`;
      }).join("")
    : '<div class="dashboard-empty">Aucun objectif renseigné.</div>';

  document.querySelector("#topClientsBody").innerHTML = topClients.length
    ? topClients.slice(0, 8).map((client) => `<tr><td><strong>${escapeHtml(client.name || "-")}</strong><small>${escapeHtml(client.code || "")}</small></td><td>${escapeHtml(formatter.format(Number(client.revenue) || 0))}</td></tr>`).join("")
    : '<tr><td colspan="2" class="dashboard-empty">Aucune donnée client.</td></tr>';

  renderHomeReminders();
  markTutorialTabDone("notes");
}

function deliveryHistoryDateValue(value) {
  const text = String(value || "").trim();
  const french = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (french) return Date.parse(`${french[3]}-${french[2]}-${french[1]}T00:00:00`);
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : 0;
}

function populateDeliveryHistoryCommercials() {
  if (!historyCommercialFilter) return;
  const selected = historyCommercialFilter.value || "all";
  const values = [...new Map(deliveryOrderHistory
    .filter((order) => order.commercialId || order.commercialName)
    .map((order) => [order.commercialId || order.commercialName, order.commercialName || order.commercialId])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], "fr"));
  historyCommercialFilter.innerHTML = '<option value="all">Tous les commerciaux</option>'
    + values.map(([id, name]) => `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`).join("");
  historyCommercialFilter.value = values.some(([id]) => id === selected) ? selected : "all";
}

function renderDeliveryOrderHistory() {
  if (!deliveryHistoryList || !historySummary) return;
  const query = normalize(historySearch?.value || "").trim();
  const commercial = historyCommercialFilter?.value || "all";
  const sort = historySort?.value || "dateDesc";
  const orders = deliveryOrderHistory.filter((order) => {
    if (commercial !== "all" && String(order.commercialId || order.commercialName) !== commercial) return false;
    if (!query) return true;
    const haystack = [order.number, order.clientCode, order.clientName, order.commercialName, order.date]
      .concat((order.lines || []).flatMap((line) => [line.reference, line.designation, line.gencode]))
      .map((value) => normalize(value || "")).join(" ");
    return haystack.includes(query);
  });
  orders.sort((a, b) => {
    if (sort === "dateAsc") return deliveryHistoryDateValue(a.date) - deliveryHistoryDateValue(b.date);
    if (sort === "clientAsc") return String(a.clientName || "").localeCompare(String(b.clientName || ""), "fr");
    if (sort === "commercialAsc") return String(a.commercialName || "").localeCompare(String(b.commercialName || ""), "fr");
    if (sort === "totalDesc") return Number(b.totalHt || 0) - Number(a.totalHt || 0);
    return deliveryHistoryDateValue(b.date) - deliveryHistoryDateValue(a.date);
  });
  const total = orders.reduce((sum, order) => sum + (Number(order.totalHt) || 0), 0);
  historySummary.textContent = `${orders.length} commande${orders.length > 1 ? "s" : ""} · ${formatter.format(total)} HT`;
  if (!orders.length) {
    deliveryHistoryList.innerHTML = '<div class="delivery-history-empty"><strong>Aucune commande trouvée</strong><span>Modifiez les filtres ou actualisez les données.</span></div>';
    return;
  }
  deliveryHistoryList.innerHTML = orders.map((order) => {
    const lines = Array.isArray(order.lines) ? order.lines : [];
    const commercialLabel = order.commercialName || order.sector || "Commercial non identifié";
    return `
      <details class="delivery-order-card" data-delivery-number="${escapeHtml(order.number || "")}">
        <summary>
          <span class="delivery-order-chevron" aria-hidden="true"></span>
          <span class="delivery-order-main"><strong>${escapeHtml(order.clientName || "Client non identifié")}</strong><small>${escapeHtml(order.clientCode || "Code client inconnu")}</small></span>
          <span><small>Bon de livraison</small><strong>${escapeHtml(order.number || "-")}</strong></span>
          <span><small>Date</small><strong>${escapeHtml(order.date || "-")}</strong></span>
          <span class="delivery-order-commercial"><small>Commercial</small><strong>${escapeHtml(commercialLabel)}</strong></span>
          <span class="delivery-order-total"><small>Total HT</small><strong>${escapeHtml(formatter.format(Number(order.totalHt) || 0))}</strong></span>
        </summary>
        <div class="delivery-order-details">
          <div class="delivery-order-meta"><span>${lines.length} produit${lines.length > 1 ? "s" : ""}</span>${order.reference ? `<span>Référence client : ${escapeHtml(order.reference)}</span>` : ""}</div>
          <div class="delivery-order-table-wrap">
            <table class="delivery-order-table">
              <thead><tr><th>Référence</th><th>Désignation</th><th>Qté</th><th>Prix net HT</th><th>Total HT</th></tr></thead>
              <tbody>${lines.map((line) => `<tr><td><strong>${escapeHtml(line.reference || "-")}</strong>${line.gencode ? `<small>${escapeHtml(line.gencode)}</small>` : ""}</td><td>${escapeHtml(line.designation || "-")}</td><td>${escapeHtml(String(line.quantity ?? "-"))}</td><td>${escapeHtml(formatter.format(Number(line.netUnitPrice) || 0))}</td><td><strong>${escapeHtml(formatter.format(Number(line.totalHt) || 0))}</strong></td></tr>`).join("") || '<tr><td colspan="5">Aucune ligne disponible.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </details>`;
  }).join("");
}

async function loadDeliveryOrderHistory(force = false) {
  if (!deliveryHistoryList || !currentSessionToken || (deliveryOrderHistoryLoaded && !force)) {
    renderDeliveryOrderHistory();
    if (deliveryOrderHistoryLoaded) setSyncStatus("ready", "Synchronisé");
    return;
  }
  historySummary.textContent = "Chargement de l’historique…";
  deliveryHistoryList.innerHTML = '<div class="delivery-history-empty">Connexion aux bons de livraison…</div>';
  try {
    const result = await postService({ action: "getDeliveryOrderHistory", token: currentSessionToken });
    if (!result?.ok) throw new Error(result?.message || "Historique indisponible.");
    deliveryOrderHistory = Array.isArray(result.orders) ? result.orders : [];
    deliveryOrderHistoryLoaded = true;
    populateDeliveryHistoryCommercials();
    renderDeliveryOrderHistory();
    setSyncStatus("ready", "Synchronisé");
  } catch (error) {
    historySummary.textContent = "Historique indisponible";
    deliveryHistoryList.innerHTML = `<div class="delivery-history-empty"><strong>Impossible de charger les commandes</strong><span>${escapeHtml(error.message || "Réessayez dans quelques instants.")}</span></div>`;
  }
}

function escapeHtml(value) {
  // Un champ absent (ex. client sans code postal) faisait planter tout
  // l'affichage (liste de suggestions de la fiche client vide).
  return (value ?? "")
    .toString()
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalize(value) {
  return (value ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function actionLabel(value) {
  const labels = {
    relance: "Relance client",
    devis: "Devis a faire",
    commande: "Commande probable",
    rien: "Rien a faire",
  };
  return labels[value] || "";
}

function setVisitActionVisibility() {
  if (!visitFollowupDaysLabel || !visitNextAction) return;
  const needsDelay = ["relance", "devis", "commande"].includes(visitNextAction.value);
  visitFollowupDaysLabel.classList.toggle("is-hidden", !needsDelay);
}

function appendVisitSummaryToNote(action) {
  const currentText = notesText.value.trim();
  const label = actionLabel(action);
  const dateLabel = formatNoteDate(notesDate.value || todayInputDate());
  const summaryLines = [
    "---- Resume fin de visite ----",
    `Client : ${selectedNotesClient.name} (${selectedNotesClient.code})`,
    `Date : ${dateLabel}`,
    `Prochaine action : ${label}`,
  ];
  if (action !== "rien") {
    summaryLines.push(`Delai prevu : ${Math.max(0, Number(visitFollowupDays.value) || 0)} jour(s)`);
  }
  const summary = summaryLines.join("\n");
  return currentText ? `${currentText}\n\n${summary}` : summary;
}

function getClientStats360(client) {
  const stats = getDashboardStats(currentUser || {});
  const list = Array.isArray(stats.allClientsStats) ? stats.allClientsStats : Array.isArray(stats.topClients) ? stats.topClients : [];
  return list.find((item) => normalize(item.code || "") === normalize(client.code || "") || normalize(item.name || "") === normalize(client.name || ""));
}

function getClientArticleStats360(client) {
  const byClient = clientArticleStats360?.byClient || {};
  const codeKey = normalize(client.code || "");
  if (codeKey && byClient[codeKey]) return byClient[codeKey];
  const nameKey = normalize(client.name || "");
  if (nameKey && byClient[nameKey]) return byClient[nameKey];
  return null;
}

function buildClientArticleFallbackSummary(articleStats) {
  const articles = Array.isArray(articleStats?.topArticles) ? articleStats.topArticles : [];
  if (!articles.length) return null;
  const ca2026 = articles.reduce((sum, article) => sum + (Number(article.ca2026) || 0), 0);
  const ca2025 = articles.reduce((sum, article) => sum + (Number(article.ca2025) || 0), 0);
  return {
    ca2026,
    ca2025,
    gapCa: ca2026 - ca2025,
  };
}

function getClientPrenet360(client) {
  return getVisiblePrenetClients().find((item) =>
    normalize(item.code || "") === normalize(client.code || "") ||
    normalize(item.name || "") === normalize(client.name || "")
  );
}

function getClient360Data(client) {
  const notes = getVisibleVisitNotes().filter((note) => note.clientCode === client.code);
  const quotes = getQuoteHistory().filter((item) => item.clientCode === client.code || normalize(item.clientName || "") === normalize(client.name || ""));
  const prenet = getClientPrenet360(client);
  return {
    stats: getClientStats360(client),
    articleStats: getClientArticleStats360(client),
    notes,
    quotes,
    orders: [],
    prenetEntries: prenet?.entries || [],
  };
}

function renderClient360Empty(message = "Recherchez un client pour afficher sa vue complete.") {
  selectedClient360 = null;
  if (client360Status) client360Status.textContent = "Client non selectionne";
  document.querySelector("#client360Grid")?.classList.add("is-empty");
  if (client360Summary) client360Summary.innerHTML = `
    <div class="client360-empty-state">
      <strong>Rechercher un client</strong>
      <span>${escapeHtml(message)}</span>
      <small>La fiche regroupera ensuite le CA, les notes, les devis, les prix nets et les futurs top articles.</small>
    </div>
  `;
  [client360Notes, client360Quotes, client360Prenets, client360Orders].forEach((container) => {
    if (container) container.innerHTML = '<div class="dashboard-empty">Aucune donnee.</div>';
  });
  [client360NotesCount, client360QuotesCount, client360PrenetCount, client360OrdersCount].forEach((badge) => {
    if (badge) badge.textContent = "0";
  });
}

function renderClient360Suggestions(query) {
  const cleanQuery = normalize(query.trim());
  if (!client360Suggestions) return;
  client360Suggestions.innerHTML = "";
  if (!cleanQuery) {
    renderClient360Empty();
    client360Suggestions.classList.remove("is-open");
    return;
  }
  const matches = visibleClients
    .filter((client) => normalize([
      client.code,
      client.name,
      client.billingCity,
      client.billingZip,
      client.deliveryCity,
      client.deliveryZip,
      client.sector,
    ].join(" ")).includes(cleanQuery))
    .slice(0, 12);
  if (!matches.length) {
    client360Suggestions.classList.remove("is-open");
    return;
  }
  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectClient360(client));
    client360Suggestions.appendChild(button);
  });
  client360Suggestions.classList.add("is-open");
}

function renderClient360List(container, items, emptyText, renderer) {
  if (!container) return;
  container.innerHTML = items.length
    ? items.map(renderer).join("")
    : `<div class="dashboard-empty">${escapeHtml(emptyText)}</div>`;
}

function renderClient360PrenetStats(entries) {
  if (!entries.length) return '<div class="dashboard-empty">Aucun prix net trouvé pour ce client.</div>';
  return `
    <div class="client360-table-wrap">
      <table class="client360-prenet-table">
        <colgroup>
          <col class="prenet-ref-col" />
          <col class="prenet-qty-col" />
          <col class="prenet-price-col" />
        </colgroup>
        <thead>
          <tr><th>Référence</th><th>Quantité</th><th>Prix net</th></tr>
        </thead>
        <tbody>${entries.map((entry) => `
          <tr>
            <td><strong>${escapeHtml(entry.ref || "-")}</strong><small>${escapeHtml(entry.designation || "")}</small></td>
            <td class="numeric">${escapeHtml(formatNumber(entry.quantity || 0))}</td>
            <td class="numeric"><strong>${escapeHtml(formatter.format(Number(entry.price) || 0))}</strong></td>
          </tr>
        `).join("")}</tbody>
      </table>
    </div>
  `;
}

function formatEvolutionPercent(value) {
  if (value === null || value === undefined || !isFinite(Number(value))) return "--";
  const percent = Number(value) * 100;
  return `${percent >= 0 ? "+" : ""}${percent.toFixed(1).replace(".", ",")}%`;
}

function formatCurrencyDelta(value) {
  const number = Number(value) || 0;
  const label = formatter.format(Math.abs(number));
  if (number > 0) return `+${label}`;
  if (number < 0) return `-${label}`;
  return formatter.format(0);
}

function formatWholeCurrency(value) {
  return wholeCurrencyFormatter.format(Number(value) || 0);
}

function formatWholeCurrencyDelta(value) {
  const number = Number(value) || 0;
  const label = wholeCurrencyFormatter.format(Math.abs(number));
  if (number > 0) return `+${label}`;
  if (number < 0) return `-${label}`;
  return wholeCurrencyFormatter.format(0);
}

function formatNumberDelta(value) {
  const number = Number(value) || 0;
  const label = formatNumber(Math.abs(number));
  if (number > 0) return `+${label}`;
  if (number < 0) return `-${label}`;
  return "0";
}

function client360StatTrendClass(value) {
  const number = Number(value);
  if (!isFinite(number) || number === 0) return "is-neutral";
  return number > 0 ? "is-up" : "is-down";
}

function renderClient360ArticleStats(topArticles) {
  if (!topArticles.length) {
    return clientArticleStats360?.available
      ? '<div class="dashboard-empty">Aucun achat trouve pour ce client dans le fichier Drive.</div>'
      : '<div class="dashboard-empty">Aucun fichier stats client/article charge depuis Drive.</div>';
  }
  const rows = topArticles.map((article, index) => {
    const gapCa = Number(article.gapCa) || ((Number(article.ca2026) || 0) - (Number(article.ca2025) || 0));
    const gapQty = Number(article.gapQuantity) || ((Number(article.quantity2026) || 0) - (Number(article.quantity2025) || 0));
    const trendClass = client360StatTrendClass(gapCa || gapQty);
    return `
      <tr>
        <td><span class="client360-rank">${index + 1}</span></td>
        <td>
          <strong>${escapeHtml(article.articleCode || "")}</strong>
          <small>${escapeHtml(article.articleName || "Article sans designation")}</small>
          ${article.family ? `<em>${escapeHtml(article.family)}</em>` : ""}
        </td>
        <td class="numeric">${escapeHtml(formatWholeCurrency(article.ca2026))}</td>
        <td class="numeric muted">${escapeHtml(formatWholeCurrency(article.ca2025))}</td>
        <td class="numeric ${trendClass}">${escapeHtml(formatWholeCurrencyDelta(gapCa))}</td>
        <td class="numeric">${escapeHtml(formatNumber(article.quantity2026 || 0))}</td>
        <td class="numeric muted">${escapeHtml(formatNumber(article.quantity2025 || 0))}</td>
        <td class="numeric ${trendClass}">${escapeHtml(formatNumberDelta(gapQty))}</td>
      </tr>
    `;
  }).join("");
  return `
    <div class="client360-article-dashboard">
      <div class="client360-table-wrap">
        <table class="client360-article-table">
          <colgroup>
            <col class="article-rank-col" />
            <col class="article-name-col" />
            <col class="article-ca-col" />
            <col class="article-ca-col" />
            <col class="article-gap-col" />
            <col class="article-qty-col" />
            <col class="article-qty-col" />
            <col class="article-qty-gap-col" />
          </colgroup>
          <thead>
            <tr>
              <th>#</th>
              <th>Article</th>
              <th>CA 2026</th>
              <th>CA N-1</th>
              <th>Écart €</th>
              <th>Qté 2026</th>
              <th>Qté N-1</th>
              <th>Écart Qté</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function getCommercialStatsRows() {
  if (!commercialStatsRowsCache) {
    const rows = [];
    const byClient = clientArticleStats360?.byClient || {};
    const allByCode = new Map(allClients.map((client) => [normalize(client.code || ""), client]));
    const allByName = new Map(allClients.map((client) => [normalize(client.name || ""), client]));
    Object.values(byClient).forEach((clientBlock) => {
      const summary = clientBlock?.summary || {};
      const client = allByCode.get(normalize(summary.clientCode || "")) || allByName.get(normalize(summary.clientName || ""));
      const articles = Array.isArray(clientBlock?.topArticles) ? clientBlock.topArticles : [];
      articles.forEach((article) => {
        const clientName = client?.name || article.clientName || summary.clientName || "Client inconnu";
        const clientCode = client?.code || article.clientCode || summary.clientCode || "";
        const quantity2026 = Number(article.quantity2026) || 0;
        const quantity2025 = Number(article.quantity2025) || 0;
        const ca2026 = Number(article.ca2026) || 0;
        const ca2025 = Number(article.ca2025) || 0;
        rows.push({
          clientName,
          clientCode,
          sector: client?.sector || article.sector || summary.sector || "",
          articleCode: article.articleCode || "",
          articleName: article.articleName || "Article sans désignation",
          family: article.family || "",
          quantity2026,
          quantity2025,
          gapQuantity: Number(article.gapQuantity) || (quantity2026 - quantity2025),
          ca2026,
          ca2025,
          gapCa: Number(article.gapCa) || (ca2026 - ca2025),
        });
      });
    });
    commercialStatsRowsCache = rows;
  }
  // Le serveur a déjà filtré clientArticleStats360 selon le rôle et les secteurs
  // de la session. Un second filtre par code/nom supprimait des lignes lorsque
  // les deux fichiers utilisaient des formats différents (ex. préfixe FR).
  return [...commercialStatsRowsCache];
}

function getStatsRowsForClients(clients) {
  // Ne parcourt que les clients demandés au lieu d'aplatir tout le dataset
  // (des milliers de lignes désormais que le plafond top 10 est retiré) :
  // c'est le cas d'usage le plus fréquent (un commercial consulte un client
  // à la fois), donc le plus rentable à accélérer côté frontend.
  const rows = [];
  (clients || []).forEach((client) => {
    const block = getClientArticleStats360(client);
    if (!block) return;
    const summary = block.summary || {};
    const articles = Array.isArray(block.topArticles) ? block.topArticles : [];
    articles.forEach((article) => {
      const quantity2026 = Number(article.quantity2026) || 0;
      const quantity2025 = Number(article.quantity2025) || 0;
      const ca2026 = Number(article.ca2026) || 0;
      const ca2025 = Number(article.ca2025) || 0;
      rows.push({
        clientName: client.name || article.clientName || summary.clientName || "Client inconnu",
        clientCode: client.code || article.clientCode || summary.clientCode || "",
        sector: client.sector || article.sector || summary.sector || "",
        articleCode: article.articleCode || "",
        articleName: article.articleName || "Article sans désignation",
        family: article.family || "",
        quantity2026,
        quantity2025,
        gapQuantity: Number(article.gapQuantity) || (quantity2026 - quantity2025),
        ca2026,
        ca2025,
        gapCa: Number(article.gapCa) || (ca2026 - ca2025),
      });
    });
  });
  return rows;
}

function getCommercialStatsClientMatches(query) {
  // Recherche directement sur la liste des clients (allClients/visibleClients),
  // déjà chargée et compacte, plutôt que sur les lignes d'articles (des
  // milliers de lignes désormais que le plafond top 10 a été retiré) : la
  // saisie du champ client n'a plus besoin d'attendre ni de parcourir les
  // statistiques Drive pour proposer des suggestions.
  const cleanQuery = normalize(query || "");
  if (!cleanQuery) return [];
  const scopeClients = currentUser?.role === "admin" ? allClients : visibleClients;
  const byKey = new Map();
  scopeClients.forEach((client) => {
    const key = normalize(client.code || client.name || "");
    if (!key || byKey.has(key)) return;
    const candidate = {
      code: client.code || "",
      name: client.name || "Client inconnu",
      sector: client.sector || "",
      city: client.deliveryCity || client.billingCity || "",
      zip: client.deliveryZip || client.billingZip || "",
      email: client.email || "",
    };
    const text = normalize([candidate.code, candidate.name, candidate.sector, candidate.zip, candidate.city].join(" "));
    if (text.includes(cleanQuery)) byKey.set(key, candidate);
  });
  return [...byKey.values()]
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "fr", { numeric: true }))
    .slice(0, 12);
}

function statsClientKey(client) {
  return normalize(client?.code || client?.name || "");
}

function renderStatsClientChips() {
  if (!statsClientChips) return;
  if (!selectedStatsClients.length) {
    statsClientChips.innerHTML = "";
    statsClientChips.classList.add("is-empty");
    return;
  }
  statsClientChips.classList.remove("is-empty");
  statsClientChips.innerHTML = selectedStatsClients.map((client) => `
    <span class="stats-client-chip">
      <span class="stats-client-chip-info">
        <strong>${escapeHtml(client.name)}</strong>
        <span>${escapeHtml(client.code || "")}</span>
      </span>
      <button type="button" class="stats-client-chip-delete" data-remove-stats-client="${escapeHtml(statsClientKey(client))}" aria-label="Retirer ce client">✕</button>
    </span>
  `).join("");
}

function selectCommercialStatsClient(client) {
  if (!client) return;
  const key = statsClientKey(client);
  if (!selectedStatsClients.some((c) => statsClientKey(c) === key)) {
    selectedStatsClients.push(client);
  }
  selectedStatsClient = client;
  if (statsClientFilter) statsClientFilter.value = "";
  if (statsReportRecipient && client?.email) statsReportRecipient.value = client.email;
  statsClientSuggestions?.classList.remove("is-open");
  renderStatsClientChips();
  renderCommercialStats();
}

function removeStatsSelectedClient(key) {
  selectedStatsClients = selectedStatsClients.filter((c) => statsClientKey(c) !== key);
  if (selectedStatsClient && statsClientKey(selectedStatsClient) === key) {
    selectedStatsClient = selectedStatsClients[selectedStatsClients.length - 1] || null;
  }
  renderStatsClientChips();
  renderCommercialStats();
}

function clearCommercialStatsClientSelection() {
  statsClientSuggestions?.classList.remove("is-open");
}

function renderCommercialStatsClientSuggestions() {
  if (!statsClientFilter || !statsClientSuggestions) return;
  const query = statsClientFilter.value.trim();
  statsClientSuggestions.innerHTML = "";
  if (!query) {
    clearCommercialStatsClientSelection();
    return;
  }
  const selectedKeys = new Set(selectedStatsClients.map((c) => statsClientKey(c)));
  const matches = getCommercialStatsClientMatches(query).filter((client) => !selectedKeys.has(statsClientKey(client)));
  if (!matches.length) {
    statsClientSuggestions.innerHTML = '<div class="suggestion-empty">Aucun client trouve.</div>';
    statsClientSuggestions.classList.add("is-open");
    return;
  }
  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml([client.code, client.sector, `${client.zip || ""} ${client.city || ""}`.trim()].filter(Boolean).join(" - "))}</span>
    `;
    button.addEventListener("click", () => selectCommercialStatsClient(client));
    statsClientSuggestions.appendChild(button);
  });
  statsClientSuggestions.classList.add("is-open");
}

function filterCommercialStatsRows() {
  const clientQueries = selectedStatsClients.map((c) => statsClientKey(c)).filter(Boolean);
  const refQuery = normalize(statsReferenceFilter?.value || "");
  const articleQuery = normalize(statsArticleFilter?.value || "");
  const sortMode = statsSortSelect?.value || "caDesc";
  const baseRows = selectedStatsClients.length ? getStatsRowsForClients(selectedStatsClients) : getCommercialStatsRows();
  const rows = baseRows.filter((row) => {
    const rowCode = normalize(row.clientCode || "");
    const rowName = normalize(row.clientName || "");
    const refText = normalize(row.articleCode);
    const articleText = normalize(row.articleName);
    return (!clientQueries.length || clientQueries.some((q) => q === rowCode || q === rowName))
      && (!refQuery || refText.includes(refQuery))
      && (!articleQuery || articleText.includes(articleQuery));
  });
  const sorters = {
    caDesc: (a, b) => b.ca2026 - a.ca2026,
    qtyDesc: (a, b) => b.quantity2026 - a.quantity2026,
    qtyAsc: (a, b) => a.quantity2026 - b.quantity2026,
    gapQtyDesc: (a, b) => b.gapQuantity - a.gapQuantity,
    gapQtyAsc: (a, b) => a.gapQuantity - b.gapQuantity,
    gapCaDesc: (a, b) => b.gapCa - a.gapCa,
    gapCaAsc: (a, b) => a.gapCa - b.gapCa,
    clientAsc: (a, b) => a.clientName.localeCompare(b.clientName, "fr", { numeric: true }),
    refAsc: (a, b) => String(a.articleCode).localeCompare(String(b.articleCode), "fr", { numeric: true }),
  };
  return rows.sort(sorters[sortMode] || sorters.caDesc);
}

function buildAdminPurchasePaMap() {
  // PA = dernier prix d'achat importé dans l'onglet admin "Comparatif achat"
  // (adminPurchaseLastDiff.newPa), jamais le fichier Drive brut du skill
  // comparatif-prix. Uniquement pertinent/chargé côté admin.
  const map = new Map();
  getAdminPurchaseSourceRows().forEach((row) => {
    const key = normalizeRefForMatchClient(row.ref || "");
    const pa = row.newPa != null ? Number(row.newPa) : null;
    if (key && pa != null && !Number.isNaN(pa)) map.set(key, pa);
  });
  return map;
}

function computeRowMargin(row, paMap) {
  const pa = paMap.get(normalizeRefForMatchClient(row.articleCode || ""));
  const quantity = Number(row.quantity2026) || 0;
  const ca = Number(row.ca2026) || 0;
  if (pa == null || quantity <= 0 || ca <= 0) return { marginTotal: null, marginPct: null };
  const unitPrice = ca / quantity;
  const marginUnit = unitPrice - pa;
  const marginTotal = marginUnit * quantity;
  const marginPct = unitPrice > 0 ? marginUnit / unitPrice : null;
  return { marginTotal, marginPct };
}

function formatMarginPct(value) {
  if (value == null || Number.isNaN(value)) return "—";
  return `${Math.round(value * 100)}%`;
}

function renderCommercialStats() {
  if (!statsArticleBody) return;
  const showMargin = currentUser?.role === "admin";
  document.querySelectorAll(".stats-margin-col").forEach((el) => el.classList.toggle("is-hidden", !showMargin));
  document.querySelector("#statsTable")?.classList.toggle("has-margin-cols", showMargin);
  const emptyColspan = showMargin ? 11 : 9;
  if (showMargin && !adminPurchaseLoaded) loadPurchaseComparatif().then(() => renderCommercialStats());
  const clientText = statsClientFilter?.value?.trim() || "";
  if (clientText && !selectedStatsClients.length) {
    if (statsSourceBadge) statsSourceBadge.textContent = clientArticleStats360?.sourceFile ? `Drive - ${clientArticleStats360.sourceFile}` : "Drive";
    if (statsTotalCa) statsTotalCa.textContent = "--";
    if (statsTotalPreviousCa) statsTotalPreviousCa.textContent = "--";
    if (statsTotalGapCa) {
      statsTotalGapCa.textContent = "--";
      statsTotalGapCa.classList.remove("is-up", "is-down");
    }
    if (statsTotalRows) statsTotalRows.textContent = "Client a valider";
    if (statsTotalGapQty) statsTotalGapQty.textContent = "Cliquez sur un client dans la liste.";
    statsArticleBody.innerHTML = `<tr><td colspan="${emptyColspan}" class="dashboard-empty">Saisis un client, puis clique sur le bon resultat pour afficher ses statistiques.</td></tr>`;
    return;
  }
  const rows = filterCommercialStatsRows();
  // Le tableau n'affiche que le top 10 articles par client (limite backend
  // identique a l'ancien systeme), donc sommer les lignes affichees sous-
  // estime le CA reel des clients ayant plus de 10 references. Quand aucun
  // filtre article/reference n'est actif, on recalcule les totaux a partir
  // du "summary" complet (non plafonne) de chaque client selectionne.
  const articleQueryActive = Boolean(normalize(statsArticleFilter?.value || ""));
  const refQueryActive = Boolean(normalize(statsReferenceFilter?.value || ""));
  const hasArticleFilter = articleQueryActive || refQueryActive;
  const selectedSummaries = selectedStatsClients
    .map((client) => getClientArticleStats360(client)?.summary)
    .filter(Boolean);
  const useFullSummary = selectedSummaries.length > 0 && !hasArticleFilter;
  let totalCa, totalPreviousCa, totalGapCa, totalGapQty, lineCountLabel;
  if (useFullSummary) {
    totalCa = selectedSummaries.reduce((sum, summary) => sum + (Number(summary.ca2026) || 0), 0);
    totalPreviousCa = selectedSummaries.reduce((sum, summary) => sum + (Number(summary.ca2025) || 0), 0);
    totalGapCa = totalCa - totalPreviousCa;
    totalGapQty = selectedSummaries.reduce((sum, summary) => sum + ((Number(summary.quantity2026) || 0) - (Number(summary.quantity2025) || 0)), 0);
    const totalArticleCount = selectedSummaries.reduce((sum, summary) => sum + (Number(summary.articleCount) || 0), 0);
    lineCountLabel = `${formatNumber(totalArticleCount)} référence${totalArticleCount > 1 ? "s" : ""}`;
  } else {
    totalCa = rows.reduce((sum, row) => sum + row.ca2026, 0);
    totalPreviousCa = rows.reduce((sum, row) => sum + row.ca2025, 0);
    totalGapCa = totalCa - totalPreviousCa;
    totalGapQty = rows.reduce((sum, row) => sum + row.gapQuantity, 0);
    lineCountLabel = `${formatNumber(rows.length)} ligne${rows.length > 1 ? "s" : ""}`;
  }
  if (statsSourceBadge) statsSourceBadge.textContent = clientArticleStats360?.sourceFile ? `Drive - ${clientArticleStats360.sourceFile}` : "Drive";
  if (statsTotalCa) statsTotalCa.textContent = formatWholeCurrency(totalCa);
  if (statsTotalPreviousCa) statsTotalPreviousCa.textContent = formatWholeCurrency(totalPreviousCa);
  if (statsTotalGapCa) {
    statsTotalGapCa.textContent = formatWholeCurrencyDelta(totalGapCa);
    statsTotalGapCa.classList.toggle("is-up", totalGapCa > 0);
    statsTotalGapCa.classList.toggle("is-down", totalGapCa < 0);
  }
  if (statsTotalRows) statsTotalRows.textContent = lineCountLabel;
  if (statsTotalGapQty) statsTotalGapQty.textContent = `Écart quantités : ${formatNumberDelta(totalGapQty)}`;
  if (!rows.length) {
    statsArticleBody.innerHTML = `<tr><td colspan="${emptyColspan}" class="dashboard-empty">${
      clientArticleStats360?.available === false
        ? (clientArticleStatsLoadPromise
          ? "Chargement des statistiques depuis le Drive… (jusqu'à 1 minute)"
          : `${clientArticleStatsLoadError ? `Statistiques non chargées : ${escapeHtml(clientArticleStatsLoadError)}` : "Aucune statistique Drive chargée pour le moment."} <button type="button" class="ghost-button compact" data-stats-retry>Réessayer</button>`)
        : "Aucune ligne ne correspond aux filtres."
    }</td></tr>`;
    statsArticleBody.querySelector("[data-stats-retry]")?.addEventListener("click", () => {
      loadClientArticleStatsFromDrive({ force: true });
      renderCommercialStats();
    });
    return;
  }
  const paMap = showMargin ? buildAdminPurchasePaMap() : null;
  statsArticleBody.innerHTML = rows.slice(0, 250).map((row) => {
    const gapCaClass = client360StatTrendClass(row.gapCa);
    const gapQtyClass = client360StatTrendClass(row.gapQuantity);
    let marginCells = "";
    if (showMargin) {
      const { marginTotal, marginPct } = computeRowMargin(row, paMap);
      const marginClass = marginTotal == null ? "muted" : client360StatTrendClass(marginTotal);
      marginCells = `
        <td class="numeric stats-margin-col ${marginClass}">${escapeHtml(formatMarginPct(marginPct))}</td>
        <td class="numeric stats-margin-col ${marginClass}">${escapeHtml(marginTotal == null ? "—" : formatWholeCurrency(marginTotal))}</td>
      `;
    }
    return `
      <tr>
        <td><strong>${escapeHtml(row.clientName)}</strong><small>${escapeHtml(row.clientCode)} ${escapeHtml(row.sector)}</small></td>
        <td><strong>${escapeHtml(row.articleCode || "-")}</strong></td>
        <td>${escapeHtml(row.articleName)}</td>
        <td class="numeric"><strong>${escapeHtml(formatNumber(row.quantity2026))}</strong></td>
        <td class="numeric muted">${escapeHtml(formatNumber(row.quantity2025))}</td>
        <td class="numeric ${gapQtyClass}">${escapeHtml(formatNumberDelta(row.gapQuantity))}</td>
        <td class="numeric"><strong>${escapeHtml(formatWholeCurrency(row.ca2026))}</strong></td>
        <td class="numeric muted">${escapeHtml(formatWholeCurrency(row.ca2025))}</td>
        <td class="numeric ${gapCaClass}">${escapeHtml(formatWholeCurrencyDelta(row.gapCa))}</td>
        ${marginCells}
      </tr>
    `;
  }).join("");
}

function exportCommercialStatsToCsv() {
  const rows = filterCommercialStatsRows();
  if (!rows.length) return;
  const showMargin = currentUser?.role === "admin";
  const header = ["Client", "Code client", "Secteur", "Référence", "Désignation", "Qté 2026", "Qté N-1", "Écart Qté", "CA 2026", "CA N-1", "Écart CA"];
  if (showMargin) header.push("Marge %", "Marge totale");
  const paMap = showMargin ? buildAdminPurchasePaMap() : null;
  const body = rows.map((row) => {
    const line = [
      row.clientName || "", row.clientCode || "", row.sector || "", row.articleCode || "", row.articleName || "",
      row.quantity2026 || 0, row.quantity2025 || 0, row.gapQuantity || 0,
      row.ca2026 || 0, row.ca2025 || 0, row.gapCa || 0,
    ];
    if (showMargin) {
      const { marginTotal, marginPct } = computeRowMargin(row, paMap);
      line.push(marginPct == null ? "" : Math.round(marginPct * 100), marginTotal == null ? "" : Math.round(marginTotal * 100) / 100);
    }
    return line;
  });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(`Statistiques_Schuller_${stamp}.csv`, [header, ...body]);
}

function buildDirectionOverview() {
  // Vue consolidée admin : reprend les mêmes données que Statistiques (CA
  // N/N-1 par client/article) et la marge (PA du dernier import Comparatif
  // achat), agrégées par client et par famille. Aucune nouvelle source de
  // données ni appel serveur supplémentaire hors celui déjà utilisé pour la
  // marge dans Statistiques.
  const rows = getCommercialStatsRows();
  const paMap = buildAdminPurchasePaMap();
  const clients = new Map();
  const families = new Map();
  let totalCa = 0;
  let totalCaPrev = 0;
  let totalMargin = 0;
  let marginKnownCa = 0;
  rows.forEach((row) => {
    const ca = Number(row.ca2026) || 0;
    const caPrev = Number(row.ca2025) || 0;
    totalCa += ca;
    totalCaPrev += caPrev;
    const { marginTotal } = computeRowMargin(row, paMap);
    if (marginTotal != null) {
      totalMargin += marginTotal;
      marginKnownCa += ca;
    }
    const clientKey = normalize(row.clientCode || row.clientName || "");
    if (clientKey) {
      if (!clients.has(clientKey)) {
        clients.set(clientKey, { key: clientKey, clientName: row.clientName, clientCode: row.clientCode, sector: row.sector, ca2026: 0, ca2025: 0, marginTotal: 0, marginKnownCa: 0 });
      }
      const client = clients.get(clientKey);
      client.ca2026 += ca;
      client.ca2025 += caPrev;
      if (marginTotal != null) {
        client.marginTotal += marginTotal;
        client.marginKnownCa += ca;
      }
    }
    const familyKey = row.family || "Famille non renseignée";
    if (!families.has(familyKey)) families.set(familyKey, { family: familyKey, ca2026: 0, ca2025: 0 });
    const family = families.get(familyKey);
    family.ca2026 += ca;
    family.ca2025 += caPrev;
  });
  const clientList = [...clients.values()].filter((client) => client.ca2026 > 0).sort((a, b) => b.ca2026 - a.ca2026);
  let cumulative = 0;
  clientList.forEach((client, index) => {
    cumulative += client.ca2026;
    client.rank = index + 1;
    client.cumulativeShare = totalCa > 0 ? cumulative / totalCa : 0;
    client.share = totalCa > 0 ? client.ca2026 / totalCa : 0;
    client.abcClass = client.cumulativeShare <= 0.8 ? "A" : client.cumulativeShare <= 0.95 ? "B" : "C";
    client.gapCa = client.ca2026 - client.ca2025;
    client.marginPct = client.marginKnownCa > 0 ? client.marginTotal / client.marginKnownCa : null;
    client.marginCoveragePct = client.ca2026 > 0 ? client.marginKnownCa / client.ca2026 : 0;
  });
  const familyList = [...families.values()]
    .map((family) => ({ ...family, gapCa: family.ca2026 - family.ca2025 }))
    .filter((family) => family.ca2026 > 0 || family.ca2025 > 0);
  return { totalCa, totalCaPrev, totalMargin, marginKnownCa, clientList, familyList };
}

function renderDirectionKpiRow(overview) {
  const { totalCa, totalCaPrev, totalMargin, marginKnownCa, clientList } = overview;
  const gapCa = totalCa - totalCaPrev;
  if (directionStatus) directionStatus.textContent = clientArticleStats360?.sourceFile ? `Drive - ${clientArticleStats360.sourceFile}` : "Drive";
  if (directionTotalCa) directionTotalCa.textContent = formatWholeCurrency(totalCa);
  if (directionTotalRows) directionTotalRows.textContent = `${formatNumber(clientList.length)} client${clientList.length > 1 ? "s" : ""} actif${clientList.length > 1 ? "s" : ""}`;
  if (directionTotalCaPrev) directionTotalCaPrev.textContent = formatWholeCurrency(totalCaPrev);
  if (directionGapCa) directionGapCa.textContent = formatWholeCurrencyDelta(gapCa);
  if (directionGapCaPct) directionGapCaPct.textContent = formatPercentDelta(percentDelta(totalCa, totalCaPrev));
  const coveragePct = totalCa > 0 ? Math.round((marginKnownCa / totalCa) * 100) : 0;
  if (directionMarginCoverage) directionMarginCoverage.textContent = `PA connu sur ${coveragePct}% du CA`;
  if (directionMarginTotal) directionMarginTotal.textContent = marginKnownCa > 0 ? formatWholeCurrency(totalMargin) : "—";
  if (directionMarginPct) directionMarginPct.textContent = marginKnownCa > 0 ? formatMarginPct(totalMargin / marginKnownCa) : "—";

}

let directionAbcSort = { key: "ca", dir: "desc" };

function sortDirectionAbcClients(clientList) {
  const { key, dir } = directionAbcSort;
  const factor = dir === "asc" ? 1 : -1;
  const list = [...clientList];
  list.sort((a, b) => {
    if (key === "client") return factor * a.clientName.localeCompare(b.clientName, "fr");
    if (key === "marge") {
      const av = a.marginPct == null ? -Infinity : a.marginPct;
      const bv = b.marginPct == null ? -Infinity : b.marginPct;
      return factor * (av - bv);
    }
    if (key === "ecart") return factor * (a.gapCa - b.gapCa);
    return factor * (a.ca2026 - b.ca2026);
  });
  return list;
}

function renderDirectionAbcSortIndicators() {
  directionAbcTable?.querySelectorAll("th[data-sort-key]").forEach((th) => {
    const active = th.dataset.sortKey === directionAbcSort.key;
    th.classList.toggle("is-sort-active", active);
    th.classList.toggle("is-sort-asc", active && directionAbcSort.dir === "asc");
    th.classList.toggle("is-sort-desc", active && directionAbcSort.dir === "desc");
  });
}

function renderDirectionAbcTable(overview) {
  if (!directionAbcBody) return;
  const { clientList } = overview;
  if (!clientList.length) {
    directionAbcBody.innerHTML = '<tr><td colspan="8" class="dashboard-empty">Aucune donnée disponible.</td></tr>';
    return;
  }
  renderDirectionAbcSortIndicators();
  const sorted = sortDirectionAbcClients(clientList).slice(0, 100);
  directionAbcBody.innerHTML = sorted.map((client) => `
    <tr>
      <td class="numeric">${client.rank}</td>
      <td><strong>${escapeHtml(client.clientName)}</strong><small>${escapeHtml(client.clientCode)} ${escapeHtml(client.sector)}</small></td>
      <td class="numeric"><strong>${escapeHtml(formatWholeCurrency(client.ca2026))}</strong></td>
      <td class="numeric">${escapeHtml(formatMarginPct(client.share))}</td>
      <td class="numeric">${escapeHtml(formatMarginPct(client.cumulativeShare))}</td>
      <td class="numeric">${client.marginPct == null ? "—" : escapeHtml(formatMarginPct(client.marginPct))}</td>
      <td class="numeric ${client360StatTrendClass(client.gapCa)}">${escapeHtml(formatWholeCurrencyDelta(client.gapCa))}</td>
      <td class="numeric"><span class="status-pill is-class-${client.abcClass.toLowerCase()}">${client.abcClass}</span></td>
    </tr>
  `).join("");
}

function renderDirectionMoversTable(target, items, nameKey, nameLabel = "clientName", codeKey = "") {
  if (!target) return;
  if (!items.length) {
    target.innerHTML = '<tr><td colspan="4" class="dashboard-empty">Aucune donnée disponible.</td></tr>';
    return;
  }
  target.innerHTML = items.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item[nameLabel])}</strong>${codeKey && item[codeKey] ? `<small>${escapeHtml(item[codeKey])}</small>` : ""}</td>
      <td class="numeric"><strong>${escapeHtml(formatWholeCurrency(item.ca2026))}</strong></td>
      <td class="numeric">${escapeHtml(formatWholeCurrency(item.ca2025))}</td>
      <td class="numeric ${client360StatTrendClass(item.gapCa)}">${escapeHtml(formatWholeCurrencyDelta(item.gapCa))}</td>
    </tr>
  `).join("");
}

let adminDirectionPurchaseLoadTriggered = false;

// ---- Direction : point du jour (remplace le classement ABC, 30/09/2026) ----
function directionCommercialLabel(sector) {
  const user = resolveUserForSector(sector);
  return [sector, user && normalize(user.name) !== normalize(sector) ? user.name : ""].filter(Boolean).join(" · ");
}

function buildDirectionClientTotals() {
  // Totaux complets par client (resume du fichier "articles par client"),
  // plus justes que la somme des seuls top articles.
  const byClient = clientArticleStats360?.byClient || {};
  const summaries = Object.values(byClient).map((block) => block?.summary).filter((summary) => summary && (summary.ca2026 != null || summary.ca2025 != null));
  if (summaries.length) {
    const allByCode = new Map(allClients.map((client) => [normalize(client.code || ""), client]));
    return summaries.map((summary) => {
      const client = allByCode.get(normalize(summary.clientCode || ""));
      const ca2026 = Number(summary.ca2026) || 0;
      const ca2025 = Number(summary.ca2025) || 0;
      return {
        clientName: client?.name || summary.clientName || "Client",
        clientCode: client?.code || summary.clientCode || "",
        sector: client?.sector || summary.sector || "",
        ca2026,
        ca2025,
        gapCa: ca2026 - ca2025,
      };
    });
  }
  const map = new Map();
  getCommercialStatsRows().forEach((row) => {
    const key = normalize(row.clientCode || row.clientName || "");
    if (!key) return;
    if (!map.has(key)) map.set(key, { clientName: row.clientName, clientCode: row.clientCode, sector: row.sector || "", ca2026: 0, ca2025: 0 });
    const item = map.get(key);
    item.ca2026 += Number(row.ca2026) || 0;
    item.ca2025 += Number(row.ca2025) || 0;
    if (!item.sector && row.sector) item.sector = row.sector;
  });
  return [...map.values()].map((item) => ({ ...item, gapCa: item.ca2026 - item.ca2025 }));
}

function directionClientCell(item) {
  return `<td><button type="button" class="direction-client-link" data-direction-client="${escapeHtml(item.clientCode || item.clientName || "")}"><strong>${escapeHtml(item.clientName || "-")}</strong><small>${escapeHtml([item.clientCode, directionCommercialLabel(item.sector)].filter(Boolean).join(" · "))}</small></button></td>`;
}

function renderDirectionDailyActions(overview) {
  const totals = buildDirectionClientTotals();
  const lost = totals.filter((item) => item.ca2025 > 0 && item.ca2026 <= 0);
  if (directionClassACount) directionClassACount.textContent = formatNumber(lost.length);
  if (directionClassADetail) directionClassADetail.textContent = lost.length
    ? `${formatWholeCurrency(lost.reduce((sum, item) => sum + item.ca2025, 0))} de CA N-1 à reconquérir`
    : "Achetaient en N-1, rien cette année";

  // Clients a relancer : perdus + fortes baisses
  const revive = totals
    .filter((item) => item.ca2025 > 0 && (item.ca2026 <= 0 || (item.gapCa <= -300 && item.ca2026 / item.ca2025 <= 0.7)))
    .sort((a, b) => a.gapCa - b.gapCa)
    .slice(0, 15);
  const reviveBody = document.querySelector("#directionReviveBody");
  const reviveCount = document.querySelector("#directionReviveCount");
  if (reviveCount) reviveCount.textContent = String(revive.length);
  if (reviveBody) {
    reviveBody.innerHTML = revive.length ? revive.map((item) => `
      <tr>
        ${directionClientCell(item)}
        <td class="numeric">${escapeHtml(formatWholeCurrency(item.ca2025))}</td>
        <td class="numeric">${item.ca2026 > 0 ? escapeHtml(formatWholeCurrency(item.ca2026)) : '<span class="direction-tag is-lost">Aucune commande</span>'}</td>
        <td class="numeric is-down"><strong>${escapeHtml(formatWholeCurrencyDelta(item.gapCa))}</strong><small>${item.ca2026 > 0 ? escapeHtml(formatPercentDelta(percentDelta(item.ca2026, item.ca2025))) : "client perdu"}</small></td>
      </tr>`).join("") : '<tr><td colspan="4" class="dashboard-empty">Aucun client à relancer : bravo !</td></tr>';
  }

  // Sans livraison recente (d'apres les BL recus)
  const dormantBody = document.querySelector("#directionDormantBody");
  const dormantCount = document.querySelector("#directionDormantCount");
  if (dormantBody) {
    if (!deliveryOrderHistoryLoaded) {
      dormantBody.innerHTML = '<tr><td colspan="3" class="dashboard-empty">Chargement des bons de livraison…</td></tr>';
      if (!adminDirectionDeliveriesTriggered) {
        adminDirectionDeliveriesTriggered = true;
        loadDeliveryOrderHistory().then(() => renderAdminDirection());
      }
    } else {
      const lastByClient = new Map();
      let firstDate = Infinity;
      deliveryOrderHistory.forEach((order) => {
        const time = deliveryHistoryDateValue(order.date);
        if (!time) return;
        firstDate = Math.min(firstDate, time);
        const key = deliveryClientKey(order.clientCode);
        if (key && (!lastByClient.has(key) || lastByClient.get(key) < time)) lastByClient.set(key, time);
      });
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const coverageDays = Number.isFinite(firstDate) ? Math.floor((now - firstDate) / dayMs) : 0;
      if (coverageDays < 30) {
        dormantBody.innerHTML = `<tr><td colspan="3" class="dashboard-empty">Pas encore assez d'historique de BL (${coverageDays} jour${coverageDays > 1 ? "s" : ""}) pour repérer les clients sans livraison depuis 30 jours.</td></tr>`;
        if (dormantCount) dormantCount.textContent = "—";
      } else {
        const dormant = totals
          .filter((item) => item.ca2026 > 0)
          .map((item) => ({ ...item, last: lastByClient.get(deliveryClientKey(item.clientCode)) || 0 }))
          .filter((item) => !item.last || (now - item.last) / dayMs > 30)
          .sort((a, b) => b.ca2026 - a.ca2026)
          .slice(0, 15);
        if (dormantCount) dormantCount.textContent = String(dormant.length);
        dormantBody.innerHTML = dormant.length ? dormant.map((item) => {
          const days = item.last ? Math.floor((now - item.last) / dayMs) : null;
          return `
          <tr>
            ${directionClientCell(item)}
            <td class="numeric">${escapeHtml(formatWholeCurrency(item.ca2026))}</td>
            <td>${days != null ? `<strong>il y a ${days} j</strong><small>${escapeHtml(new Date(item.last).toLocaleDateString("fr-FR"))}</small>` : `<span class="direction-tag is-lost">Aucune depuis ${coverageDays} j</span>`}</td>
          </tr>`;
        }).join("") : '<tr><td colspan="3" class="dashboard-empty">Tous les bons clients ont été livrés ces 30 derniers jours.</td></tr>';
      }
    }
  }

  // Resultats par secteur
  const sectorBody = document.querySelector("#directionSectorBody");
  if (sectorBody) {
    const sectors = new Map();
    totals.forEach((item) => {
      const key = item.sector || "Secteur non renseigné";
      if (!sectors.has(key)) sectors.set(key, { sector: key, ca2026: 0, ca2025: 0, active: 0, lost: 0 });
      const sector = sectors.get(key);
      sector.ca2026 += item.ca2026;
      sector.ca2025 += item.ca2025;
      if (item.ca2026 > 0) sector.active += 1;
      if (item.ca2025 > 0 && item.ca2026 <= 0) sector.lost += 1;
    });
    const list = [...sectors.values()].sort((a, b) => b.ca2026 - a.ca2026);
    sectorBody.innerHTML = list.length ? list.map((item) => {
      const gap = item.ca2026 - item.ca2025;
      return `
      <tr>
        <td><strong>${escapeHtml(item.sector)}</strong><small>${escapeHtml(normalize(resolveUserForSector(item.sector)?.name || "") === normalize(item.sector) ? "" : (resolveUserForSector(item.sector)?.name || ""))}</small></td>
        <td class="numeric"><strong>${escapeHtml(formatWholeCurrency(item.ca2026))}</strong></td>
        <td class="numeric">${escapeHtml(formatWholeCurrency(item.ca2025))}</td>
        <td class="numeric ${client360StatTrendClass(gap)}"><strong>${escapeHtml(formatWholeCurrencyDelta(gap))}</strong><small>${escapeHtml(formatPercentDelta(percentDelta(item.ca2026, item.ca2025)))}</small></td>
        <td class="numeric">${formatNumber(item.active)}</td>
        <td class="numeric">${item.lost ? `<span class="direction-tag is-lost">${formatNumber(item.lost)}</span>` : "0"}</td>
      </tr>`;
    }).join("") : '<tr><td colspan="6" class="dashboard-empty">Aucune donnée disponible.</td></tr>';
  }

  // Marges a surveiller
  const marginBody = document.querySelector("#directionLowMarginBody");
  const marginCount = document.querySelector("#directionLowMarginCount");
  if (marginBody) {
    const low = overview.clientList
      .filter((client) => client.marginPct != null && client.marginCoveragePct >= 0.5 && client.marginPct < 0.25)
      .sort((a, b) => b.ca2026 - a.ca2026)
      .slice(0, 12);
    if (marginCount) marginCount.textContent = String(low.length);
    marginBody.innerHTML = !adminPurchaseLoaded && !low.length
      ? '<tr><td colspan="4" class="dashboard-empty">Importez un fichier dans Comparatif achat pour calculer les marges.</td></tr>'
      : low.length ? low.map((client) => `
        <tr>
          ${directionClientCell(client)}
          <td class="numeric">${escapeHtml(formatWholeCurrency(client.ca2026))}</td>
          <td class="numeric">${escapeHtml(formatWholeCurrency(client.marginTotal))}</td>
          <td class="numeric is-down"><strong>${escapeHtml(formatMarginPct(client.marginPct))}</strong></td>
        </tr>`).join("") : '<tr><td colspan="4" class="dashboard-empty">Aucun client important sous 25 % de marge.</td></tr>';
  }
}

let adminDirectionDeliveriesTriggered = false;

// ---------------------------------------------------------------------------
// Relances clients (14/10/2026) : qui n'a pas encore commandé ce mois-ci,
// depuis quand, et combien de chiffre d'affaires est en jeu.
// Sources croisées :
//  - fichier CA du mois (Drive, celui du Journal de bord) : CA du mois par client ;
//  - bons de livraison reçus (Historique commandes) : date de la dernière livraison ;
//  - commandes saisies dans le CRM : date de saisie ;
//  - fichier "Articles par client" : CA 2025 / 2026 pour estimer l'enjeu ;
//  - notes clients : date du dernier contact noté.
// ---------------------------------------------------------------------------
let monthClientRevenue = { loaded: false, byKey: new Map(), sourceFile: "", updatedAt: "", monthLabel: "" };
let relanceDataPromise = null;

function relanceClientKey(value) {
  return normalize(value || "").replace(/\s+/g, "").replace(/^fr/, "");
}

function rememberMonthClientRevenue(rows, result) {
  const byKey = new Map();
  (rows || []).forEach((row) => {
    const client = typeof findStatsClient === "function" ? findStatsClient(row) : null;
    const key = relanceClientKey(client?.code || row.clientCode || "");
    const nameKey = normalize(client?.name || row.clientName || "");
    const revenue = Number(row.revenue) || 0;
    if (key) byKey.set(key, (byKey.get(key) || 0) + revenue);
    else if (nameKey) byKey.set(`name:${nameKey}`, (byKey.get(`name:${nameKey}`) || 0) + revenue);
  });
  monthClientRevenue = {
    loaded: true,
    byKey,
    sourceFile: result?.sourceFile || "",
    updatedAt: result?.updatedAt || "",
    monthLabel: result?.objectiveMonthLabel || "",
  };
  if (relanceView && !relanceView.classList.contains("is-hidden")) renderRelance();
}

function relanceDaysSince(time) {
  if (!time) return null;
  return Math.max(0, Math.floor((Date.now() - time) / 86400000));
}

function relanceFormatDate(time) {
  return time ? new Date(time).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
}

function relancePortfolio() {
  if (!currentUser) return [];
  if (currentUser.role === "admin") return allClients.slice();
  return getClientsForUser(currentUser);
}

function buildRelanceRows() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const monthIndex = now.getMonth() + 1;
  const lastDelivery = new Map();
  let earliestDelivery = 0;
  (deliveryOrderHistory || []).forEach((order) => {
    const key = relanceClientKey(order.clientCode);
    const time = deliveryHistoryDateValue(order.date);
    if (!key || !time) return;
    if (!earliestDelivery || time < earliestDelivery) earliestDelivery = time;
    const current = lastDelivery.get(key);
    if (!current || time > current.time) lastDelivery.set(key, { time, amount: Number(order.totalHt) || 0, number: order.number || "", source: "BL" });
  });
  const crmOrders = new Map();
  (typeof getStoredOrders === "function" ? getStoredOrders() : []).forEach((order) => {
    const key = relanceClientKey(order.client?.code);
    const time = Date.parse(order.isoDate || "") || 0;
    if (!key || !time) return;
    const current = crmOrders.get(key);
    if (!current || time > current.time) crmOrders.set(key, { time, amount: Number(order.total) || 0, number: order.orderNumber || "", source: "CRM" });
  });
  const lastNotes = new Map();
  getStoredNotes().forEach((note) => {
    const key = relanceClientKey(note.clientCode);
    const time = Date.parse(note.date || note.createdAt || "") || 0;
    if (!key || !time) return;
    if (!lastNotes.has(key) || time > lastNotes.get(key).time) lastNotes.set(key, { time, text: note.text || "", id: note.id, relance: isRelanceNote(note), mine: note.userId === currentUser?.id });
  });
  const statsByKey = new Map();
  Object.values(clientArticleStats360?.byClient || {}).forEach((block) => {
    const summary = block?.summary;
    if (summary?.clientCode) statsByKey.set(relanceClientKey(summary.clientCode), summary);
  });

  return relancePortfolio().map((client) => {
    const key = relanceClientKey(client.code);
    const summary = statsByKey.get(key) || null;
    const ca2025 = Number(summary?.ca2025) || 0;
    const ca2026 = Number(summary?.ca2026) || 0;
    const monthRevenue = monthClientRevenue.byKey.get(key) ?? monthClientRevenue.byKey.get(`name:${normalize(client.name || "")}`) ?? 0;
    const delivery = lastDelivery.get(key) || null;
    const crm = crmOrders.get(key) || null;
    const last = [delivery, crm].filter(Boolean).sort((a, b) => b.time - a.time)[0] || null;
    const orderedThisMonth = monthRevenue > 0 || Boolean(last && last.time >= monthStart);
    const monthlyAverage = ca2025 > 0 ? ca2025 / 12 : (ca2026 > 0 ? ca2026 / monthIndex : 0);
    const days = last ? relanceDaysSince(last.time) : null;
    let level = "ok";
    if (!orderedThisMonth) {
      if (days == null || days > 60) level = "urgent";
      else if (days > 30) level = "relance";
      else level = "watch";
    }
    const active = ca2025 > 0 || ca2026 > 0 || Boolean(last) || monthRevenue > 0;
    const urgencyWeight = level === "urgent" ? 1.6 : level === "relance" ? 1.3 : level === "watch" ? 1 : 0;
    return {
      client, key, ca2025, ca2026, monthRevenue, monthlyAverage, last, days, orderedThisMonth, level, active,
      lastNote: lastNotes.get(key) || null,
      priority: monthlyAverage * urgencyWeight + (days || 90) * 2,
    };
  }).concat([]).map((row) => ({ ...row, earliestDelivery }));
}

const relanceEuro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
function relanceCurrency(value) {
  return relanceEuro.format(Math.round(Number(value) || 0));
}

function relanceLevelLabel(row) {
  if (row.level === "ok") return "Commandé ce mois";
  if (row.level === "urgent") return "Urgent";
  if (row.level === "relance") return "À relancer";
  return "À surveiller";
}

function relanceLastOrderText(row) {
  if (row.last) {
    const ago = row.days === 0 ? "aujourd'hui" : row.days === 1 ? "hier" : `il y a ${row.days} jours`;
    const what = row.last.source === "BL" ? "livraison" : "commande saisie";
    return `<strong>${escapeHtml(relanceFormatDate(row.last.time))}</strong> <span>${ago} · ${what}${row.last.amount ? ` · ${escapeHtml(relanceCurrency(row.last.amount))}` : ""}</span>`;
  }
  if (row.monthRevenue > 0) return `<strong>Ce mois-ci</strong> <span>date exacte non disponible</span>`;
  const since = row.earliestDelivery ? relanceFormatDate(row.earliestDelivery) : "";
  return `<strong>Aucune depuis le ${escapeHtml(since || "début du suivi")}</strong> <span>pas de livraison reçue sur la période suivie</span>`;
}

function renderRelanceCard(row) {
  const client = row.client;
  const city = client.deliveryCity || client.billingCity || "";
  const progress = row.monthlyAverage > 0 ? Math.min(100, Math.round((row.monthRevenue / row.monthlyAverage) * 100)) : (row.monthRevenue > 0 ? 100 : 0);
  const contacted = row.lastNote && row.lastNote.time >= new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  return `
    <article class="relance-card is-${row.level}" data-relance-client="${escapeHtml(client.code || "")}">
      <div class="relance-card-main">
        <div class="relance-card-title">
          <span class="relance-pill is-${row.level}">${escapeHtml(relanceLevelLabel(row))}</span>
          ${contacted ? `<span class="relance-pill is-contact">Contacté le ${escapeHtml(relanceFormatDate(row.lastNote.time))}</span>` : ""}
          <h3>${escapeHtml(client.name || "Client")}</h3>
          <p>${escapeHtml([client.code, city, currentUser?.role === "admin" ? client.sector : ""].filter(Boolean).join(" · "))}</p>
        </div>
        <div class="relance-facts">
          <div class="relance-fact"><span>Dernière commande</span>${relanceLastOrderText(row)}</div>
          <div class="relance-fact"><span>CA ce mois</span><strong>${escapeHtml(relanceCurrency(row.monthRevenue))}</strong><span>${row.monthlyAverage > 0 ? `habituellement ≈ ${escapeHtml(relanceCurrency(row.monthlyAverage))} / mois` : "pas d'historique de CA"}</span>
            ${row.monthlyAverage > 0 ? `<div class="relance-progress" aria-hidden="true"><i style="width:${progress}%"></i></div>` : ""}
          </div>
          <div class="relance-fact"><span>CA cumulé</span><strong>${escapeHtml(relanceCurrency(row.ca2026))}</strong><span>2025 : ${escapeHtml(relanceCurrency(row.ca2025))}</span></div>
        </div>
      </div>
      <div class="relance-actions">
        ${row.last?.source === "BL" && row.last.number ? `<button class="ghost-button compact" type="button" data-relance-last-order="${escapeHtml(row.last.number)}" data-relance-client-code="${escapeHtml(client.code || "")}">Voir sa dernière commande</button>` : ""}
        ${client.email ? `<a class="ghost-button compact" href="mailto:${escapeHtml(client.email)}">E-mail</a>` : ""}
        <button class="ghost-button compact" type="button" data-relance-open="${escapeHtml(client.code || "")}">Fiche client</button>
        ${row.level !== "ok" && contacted && row.lastNote.relance && row.lastNote.mine
          ? `<button class="ghost-button compact relance-undo" type="button" data-relance-undo="${escapeHtml(row.lastNote.id)}">Annuler la relance</button>`
          : row.level !== "ok" ? `<button class="primary-button compact" type="button" data-relance-done="${escapeHtml(client.code || "")}">Relance faite</button>` : ""}
      </div>
      <button class="relance-products-toggle" type="button" data-relance-products="${escapeHtml(client.code || "")}" aria-expanded="false">Produits habituels <span aria-hidden="true">▾</span></button>
      <div class="relance-products is-hidden" data-relance-products-panel="${escapeHtml(client.code || "")}"></div>
    </article>`;
}

function renderRelance() {
  const list = document.querySelector("#relanceList");
  if (!list || !currentUser) return;
  const isAdmin = currentUser.role === "admin";
  const sectorField = document.querySelector("#relanceSectorField");
  const sectorSelect = document.querySelector("#relanceSector");
  sectorField?.classList.toggle("is-hidden", !isAdmin);
  const rows = buildRelanceRows().filter((row) => row.active && !isInternalRelanceClient(row.client));
  if (isAdmin && sectorSelect) {
    const current = sectorSelect.value || "all";
    const sectors = [...new Set(rows.map((row) => row.client.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
    sectorSelect.innerHTML = `<option value="all">Tous les secteurs</option>${sectors.map((sector) => `<option value="${escapeHtml(sector)}">${escapeHtml(directionCommercialLabel ? directionCommercialLabel(sector) : sector)}</option>`).join("")}`;
    sectorSelect.value = sectors.includes(current) ? current : "all";
  }
  const sector = isAdmin ? (sectorSelect?.value || "all") : "all";
  const intro = document.querySelector("#relanceIntro");
  if (intro) intro.textContent = isAdmin
    ? "Les clients de tous les secteurs qui n'ont pas encore commandé ce mois-ci, classés par chiffre d'affaires en jeu."
    : "Les clients de votre portefeuille qui n'ont pas encore commandé ce mois-ci, du plus important au moins important.";
  const scoped = rows.filter((row) => sector === "all" || row.client.sector === sector);

  const ordered = scoped.filter((row) => row.orderedThisMonth);
  const todo = scoped.filter((row) => !row.orderedThisMonth);
  const urgent = todo.filter((row) => row.level === "urgent");
  const atStake = todo.reduce((sum, row) => sum + row.monthlyAverage, 0);
  const share = scoped.length ? Math.round((ordered.length / scoped.length) * 100) : 0;
  const kpis = document.querySelector("#relanceKpis");
  if (kpis) kpis.innerHTML = `
    <div class="relance-kpi"><span>Clients actifs</span><strong>${scoped.length}</strong><small>dans ${isAdmin ? "le périmètre affiché" : "votre portefeuille"}</small></div>
    <div class="relance-kpi is-ok"><span>Ont commandé ce mois</span><strong>${ordered.length}</strong><small>${share} % du portefeuille</small></div>
    <div class="relance-kpi is-todo"><span>À relancer</span><strong>${todo.length}</strong><small>dont ${urgent.length} urgent${urgent.length > 1 ? "s" : ""} (+60 jours)</small></div>
    <div class="relance-kpi is-stake"><span>CA à aller chercher</span><strong>${escapeHtml(relanceCurrency(atStake))}</strong><small>CA mensuel habituel des clients à relancer</small></div>`;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthBar = document.querySelector("#relanceMonthBar");
  if (monthBar) {
    const monthName = now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const dayPct = Math.round((now.getDate() / daysInMonth) * 100);
    const left = daysInMonth - now.getDate();
    const ahead = share >= dayPct;
    monthBar.innerHTML = `
      <div class="relance-month-head">
        <div><span class="relance-month-name">${escapeHtml(monthName.charAt(0).toUpperCase() + monthName.slice(1))}</span>
          <span class="relance-month-sub">${share} % des clients ont commandé · ${dayPct} % du mois écoulé</span></div>
        <div class="relance-month-left ${left <= 7 ? "is-late" : ""}"><strong>${left}</strong><span>jour${left > 1 ? "s" : ""} pour relancer</span></div>
      </div>
      <div class="relance-month-track" style="--days:${daysInMonth}" role="img" aria-label="${share} % des clients ont commandé, jour ${now.getDate()} sur ${daysInMonth}">
        <i class="${ahead ? "is-ahead" : "is-behind"}" style="width:${Math.max(share, 2)}%"><span>${ordered.length} / ${scoped.length}</span></i>
        <b style="left:${dayPct}%"><em>Aujourd'hui · ${now.getDate()}/${daysInMonth}</em></b>
      </div>
      <p class="relance-month-hint ${ahead ? "is-ahead" : "is-behind"}">${ahead ? "Bon rythme : plus de clients ont commandé que de jours écoulés." : `En retard sur le mois : ${Math.max(0, Math.ceil((dayPct / 100) * scoped.length) - ordered.length)} client(s) de plus devraient déjà avoir commandé.`}</p>`;
  }
  const badge = document.querySelector("#relanceBadge");
  if (badge && !isAdmin) {
    badge.textContent = String(urgent.length);
    badge.classList.toggle("is-hidden", !urgent.length);
  }

  const query = normalize(document.querySelector("#relanceSearch")?.value || "");
  const status = document.querySelector("#relanceStatus")?.value || "todo";
  const sort = document.querySelector("#relanceSort")?.value || "priority";
  let visible = status === "ordered" ? ordered : status === "all" ? scoped : status === "urgent" ? urgent : todo;
  if (query) visible = visible.filter((row) => normalize([row.client.name, row.client.code, row.client.deliveryCity, row.client.billingCity].join(" ")).includes(query));
  visible = visible.slice().sort((a, b) => {
    if (sort === "name") return String(a.client.name || "").localeCompare(String(b.client.name || ""), "fr");
    if (sort === "oldest") return (a.last?.time || 0) - (b.last?.time || 0);
    if (a.orderedThisMonth !== b.orderedThisMonth) return a.orderedThisMonth ? 1 : -1;
    return b.priority - a.priority;
  });
  relanceExportState = { rows: visible, scoped, sector, status, query: document.querySelector("#relanceSearch")?.value || "" };
  const statusText = document.querySelector("#relanceStatusText");
  const loading = !monthClientRevenue.loaded || !deliveryOrderHistoryLoaded;
  if (statusText) statusText.textContent = loading ? "Chargement des dernières données…" : `${visible.length} client${visible.length > 1 ? "s" : ""} affiché${visible.length > 1 ? "s" : ""}`;
  const limit = 150;
  list.innerHTML = visible.length
    ? visible.slice(0, limit).map(renderRelanceCard).join("") + (visible.length > limit ? `<p class="relance-more">${visible.length - limit} autres clients : affinez avec la recherche.</p>` : "")
    : `<div class="dashboard-empty">${status === "ordered" ? "Aucun client n'a encore commandé ce mois-ci." : "Bravo, aucun client à relancer avec ces filtres."}</div>`;
  const source = document.querySelector("#relanceSource");
  if (source) {
    const parts = [];
    if (monthClientRevenue.sourceFile) parts.push(`CA du mois : ${monthClientRevenue.sourceFile}${monthClientRevenue.updatedAt ? ` (mis à jour le ${monthClientRevenue.updatedAt})` : ""}`);
    if (deliveryOrderHistoryLoaded) parts.push(`${deliveryOrderHistory.length} bons de livraison reçus`);
    if (clientArticleStats360?.sourceFile) parts.push(`CA annuel : ${clientArticleStats360.sourceFile}`);
    source.textContent = parts.length ? `Sources : ${parts.join(" · ")}.` : "";
  }
}

// Export PDF « tournées » (10/11/2026) : document lisible sur tablette pour suivre le mois et organiser
// les visites. Tournées proposées : 8 clients max par jour, moins de 100 km entre deux clients,
// 500 km max de route estimée sur la tournée (distance à vol d'oiseau x 1,28, hors trajet domicile).
let relanceExportState = { rows: [], scoped: [], sector: "all", status: "todo", query: "" };
const RELANCE_TOUR = { maxStops: 8, maxLegKm: 100, maxTourKm: 500, roadFactor: 1.28 };

function relanceArticlesFor(code) {
  const block = Object.values(clientArticleStats360?.byClient || {}).find((item) => relanceClientKey(item?.summary?.clientCode) === relanceClientKey(code));
  return (block?.topArticles || [])
    .filter((article) => (Number(article.ca2025) || 0) > 0 || (Number(article.ca2026) || 0) > 0)
    // Lignes de facturation (FACTURE, REMISE, PORT...) : pas des produits à reproposer.
    .filter((article) => /\d/.test(String(article.articleCode || "")) && !/^(facture|remise|port|frais|avoir)\b/i.test(String(article.articleName || "")));
}

// Produits à reproposer : achetés l'an dernier, en net recul (ou plus commandés) cette année ;
// à défaut, les produits habituels du client.
function relanceProductsToPropose(code, limit = 3) {
  const articles = relanceArticlesFor(code);
  const recul = articles
    .filter((a) => (Number(a.ca2025) || 0) > 0 && (Number(a.ca2026) || 0) < (Number(a.ca2025) || 0) * 0.7)
    .sort((a, b) => ((Number(b.ca2025) || 0) - (Number(b.ca2026) || 0)) - ((Number(a.ca2025) || 0) - (Number(a.ca2026) || 0)))
    .slice(0, limit)
    .map((a) => ({ code: a.articleCode, name: a.articleName || "", pct: Math.round(((Number(a.ca2026) || 0) / Number(a.ca2025) - 1) * 100), lost: !(Number(a.ca2026) > 0) }));
  if (recul.length) return { kind: "recul", items: recul };
  const usual = articles
    .sort((a, b) => Math.max(Number(b.ca2025) || 0, Number(b.ca2026) || 0) - Math.max(Number(a.ca2025) || 0, Number(a.ca2026) || 0))
    .slice(0, limit)
    .map((a) => ({ code: a.articleCode, name: a.articleName || "" }));
  return { kind: "habituel", items: usual };
}

function relanceRoadKm(a, b) {
  return distanceKmBetweenPoints(a, b) * RELANCE_TOUR.roadFactor;
}

function relancePathKm(points) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) total += relanceRoadKm(points[index - 1], points[index]);
  return total;
}

// Regroupe les clients à relancer en tournées d'une journée, en partant à chaque fois du client le plus
// prioritaire restant, puis en ajoutant le meilleur compromis priorité / détour, sans casser les règles.
// Regroupe les clients en tournées d'une journée, en partant à chaque fois du client le plus important
// restant, puis en ajoutant le meilleur compromis importance / détour, sans casser les règles.
// Avec un domicile (home) : chaque tournée part du domicile et y revient, et les 500 km incluent
// l'aller et le retour. Les clients trop loin pour un aller-retour dans la journée sont regroupés
// à part en « déplacements avec nuit sur place » (mêmes règles, sans le domicile).
// Répartit une tournée sur le nombre de jours utile (8 clients et ~500 km max par jour, sans dépasser
// la durée choisie), en journées équilibrées ; chaque soir, nuit sur place près du dernier client du jour.
function relanceDayPlan(legs, backKm, maxDays) {
  // Découpe la tournée en jours consécutifs : 8 clients max par jour, en minimisant le km du jour le plus chargé.
  const count = legs.length;
  const cap = RELANCE_TOUR.maxStops;
  const days = Math.max(1, Math.min(maxDays, count));
  const prefix = [0];
  legs.forEach((value) => prefix.push(prefix[prefix.length - 1] + value));
  const segKm = (a, b) => prefix[b] - prefix[a] + (b === count ? backKm || 0 : 0);
  const solve = (d) => {
    // best[k][i] = coût max minimal pour couvrir les i premiers arrêts en k jours
    const best = Array.from({ length: d + 1 }, () => new Array(count + 1).fill(Infinity));
    const from = Array.from({ length: d + 1 }, () => new Array(count + 1).fill(-1));
    best[0][0] = 0;
    for (let k = 1; k <= d; k += 1) {
      for (let i = 1; i <= count; i += 1) {
        for (let a = Math.max(0, i - cap); a < i; a += 1) {
          if (best[k - 1][a] === Infinity) continue;
          const value = Math.max(best[k - 1][a], segKm(a, i));
          if (value < best[k][i]) { best[k][i] = value; from[k][i] = a; }
        }
      }
    }
    if (best[d][count] === Infinity) return null;
    const plan = [];
    let i = count;
    for (let k = d; k >= 1; k -= 1) { const a = from[k][i]; plan.unshift({ start: a, end: i }); i = a; }
    return { max: best[d][count], plan };
  };
  let chosen = null;
  for (let d = Math.max(1, Math.ceil(count / cap)); d <= days; d += 1) {
    const result = solve(d);
    if (!result) continue;
    chosen = result;
    if (result.max <= RELANCE_TOUR.maxTourKm) break;
  }
  if (!chosen) chosen = { plan: [{ start: 0, end: count }] };
  return chosen.plan.map((day) => ({ ...day, km: Math.round(segKm(day.start, day.end)) }));
}

function buildRelanceTours(rows, weightOf = (row) => row.priority || 0, home = null, days = 1) {
  const maxStops = RELANCE_TOUR.maxStops * days;
  const maxKm = RELANCE_TOUR.maxTourKm * days;
  const all = rows
    .map((row) => ({ row, point: getClientCoordinates(row.client) }))
    .filter((item) => item.point)
    .sort((a, b) => weightOf(b.row) - weightOf(a.row) || String(a.row.client.code || "").localeCompare(String(b.row.client.code || "")));
  const maxPriority = Math.max(1, ...all.map((item) => weightOf(item.row)));
  const homePoint = home && Number.isFinite(Number(home.lat)) && Number.isFinite(Number(home.lng)) ? { lat: Number(home.lat), lng: Number(home.lng) } : null;
  const tours = [];
  const isolated = [];
  const routeKm = (items, withHome) => relancePathKm(withHome ? [homePoint, ...items.map((item) => item.point), homePoint] : items.map((item) => item.point));
  const build = (pool, withHome) => {
    while (pool.length) {
      const tour = [pool.shift()];
      while (tour.length < maxStops) {
        let best = null;
        const baseKm = routeKm(tour, withHome);
        pool.forEach((candidate, poolIndex) => {
          for (let position = 0; position <= tour.length; position += 1) {
            const path = tour.slice(0, position).concat(candidate, tour.slice(position));
            const points = path.map((item) => item.point);
            const legsOk = points.every((point, index) => index === 0 || relanceRoadKm(points[index - 1], point) <= RELANCE_TOUR.maxLegKm);
            if (!legsOk) continue;
            const total = routeKm(path, withHome);
            if (total > maxKm) continue;
            const detour = total - baseKm;
            const score = (0.35 + weightOf(candidate.row) / maxPriority) / (1 + detour / 20);
            if (!best || score > best.score) best = { score, poolIndex, path };
          }
        });
        if (!best) break;
        pool.splice(best.poolIndex, 1);
        tour.splice(0, tour.length, ...best.path);
      }
      if (tour.length === 1) { isolated.push(tour[0].row); continue; }
      const points = tour.map((item) => item.point);
      const legs = points.map((point, index) => (index === 0 ? (withHome ? relanceRoadKm(homePoint, point) : 0) : relanceRoadKm(points[index - 1], point)));
      const backKm = withHome ? relanceRoadKm(points[points.length - 1], homePoint) : 0;
      tours.push({
        stops: tour.map((item, index) => ({ row: item.row, legKm: Math.round(legs[index]) })),
        km: Math.round(legs.reduce((sum, value) => sum + value, 0) + backKm),
        backKm: Math.round(backKm),
        dayPlan: relanceDayPlan(legs, backKm, days),
        fromHome: withHome,
        overnight: Boolean(homePoint) && !withHome,
        stake: tour.reduce((sum, item) => sum + (item.row.monthlyAverage || 0), 0),
        urgent: tour.filter((item) => item.row.level === "urgent").length,
      });
    }
  };
  if (homePoint) {
    const dayTrip = all.filter((item) => 2 * relanceRoadKm(homePoint, item.point) <= maxKm);
    const far = all.filter((item) => !dayTrip.includes(item));
    build(dayTrip, true);
    build(far, false);
  } else {
    build(all, false);
  }
  const noGps = rows.filter((row) => !getClientCoordinates(row.client));
  tours.sort((a, b) => Number(a.overnight) - Number(b.overnight) || b.stake - a.stake);
  return { tours, isolated, noGps };
}

function relanceTourZone(tour) {
  const counts = new Map();
  tour.stops.forEach(({ row }) => {
    const city = row.client.deliveryCity || row.client.billingCity || "";
    counts.set(city, (counts.get(city) || 0) + 1);
  });
  const deps = [...new Set(tour.stops.map(({ row }) => String(row.client.deliveryZip || row.client.billingZip || "").slice(0, 2)).filter(Boolean))];
  const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  return `${main}${deps.length ? ` (${deps.join(", ")})` : ""}`;
}

let relancePdfLibPromise = null;
function loadRelancePdfLib() {
  if (window.html2pdf) return Promise.resolve();
  if (!relancePdfLibPromise) {
    relancePdfLibPromise = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "assets/vendor/html2pdf.bundle.min.js";
      tag.onload = resolve;
      tag.onerror = () => { relancePdfLibPromise = null; reject(new Error("Module PDF indisponible. Vérifiez la connexion puis réessayez.")); };
      document.head.appendChild(tag);
    });
  }
  return relancePdfLibPromise;
}

// Le compte interne Schuller (factures, avoirs...) n'est pas un client à relancer.
function isInternalRelanceClient(client) {
  return /schuller/i.test(String(client?.name || ""));
}

function buildRelancePdfHtml(state) {
  const esc = escapeHtml;
  const rows = (state.rows || []).filter((row) => !isInternalRelanceClient(row.client));
  const scoped = (state.scoped || state.rows || []).filter((row) => !isInternalRelanceClient(row.client));
  const todoRows = rows.filter((row) => !row.orderedThisMonth);
  const ordered = scoped.filter((row) => row.orderedThisMonth);
  const todoAll = scoped.filter((row) => !row.orderedThisMonth);
  const urgentAll = todoAll.filter((row) => row.level === "urgent");
  const stake = todoAll.reduce((sum, row) => sum + (row.monthlyAverage || 0), 0);
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayPct = Math.round((now.getDate() / daysInMonth) * 100);
  const share = scoped.length ? Math.round((ordered.length / scoped.length) * 100) : 0;
  const monthName = now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const isAdmin = currentUser?.role === "admin";
  const sectorLabel = isAdmin
    ? (state.sector === "all" ? "Tous les secteurs" : (typeof directionCommercialLabel === "function" ? directionCommercialLabel(state.sector) : state.sector))
    : ((currentUser?.sectors || []).join(" + ") || currentUser?.name || "Mon secteur");
  const pdfHome = typeof tourPlan !== "undefined" ? (currentUser?.role === "admin" ? (tourPlan.homes || {})[state.sector] : (currentUser?.sectors || []).map((sector) => (tourPlan.homes || {})[sector]).find(Boolean)) : null;
  const pdfDays = typeof tourPlan !== "undefined" ? (tourPlan.days || 3) : 3;
  const { tours, isolated, noGps } = buildRelanceTours(todoRows, undefined, pdfHome || null, pdfDays);
  const levelText = (row) => ({ urgent: "Urgent", relance: "À relancer", watch: "À surveiller", ok: "Commandé" }[row.level] || "");
  const city = (row) => `${row.client.deliveryCity || row.client.billingCity || ""} ${row.client.deliveryZip || row.client.billingZip ? `(${row.client.deliveryZip || row.client.billingZip})` : ""}`.trim();
  const daysText = (row) => (row.last ? `${row.days} j` : "—");
  const monthBar = (row) => {
    const pct = row.monthlyAverage > 0 ? Math.min(100, Math.round((row.monthRevenue / row.monthlyAverage) * 100)) : 0;
    return `<div class="rp-bar"><i style="width:${pct}%"></i></div><div class="rp-bar-txt">${esc(relanceCurrency(row.monthRevenue))} / ${esc(relanceCurrency(row.monthlyAverage))}</div>`;
  };
  const trend = (row) => {
    if (!(row.ca2025 > 0)) return "";
    const pct = Math.round((row.ca2026 / row.ca2025 - 1) * 100);
    return `<span class="rp-trend ${pct < 0 ? "is-down" : "is-up"}">${pct > 0 ? "+" : ""}${pct} % sur l'année</span>`;
  };
  const propose = (row) => {
    const { kind, items } = relanceProductsToPropose(row.client.code);
    if (!items.length) return "";
    return `<div class="rp-prod ${kind === "recul" ? "is-recul" : ""}"><b>${kind === "recul" ? "À reproposer" : "Habituel"} :</b> ${items.map((item) => `${esc(item.code)} ${esc(item.name)}${kind === "recul" ? ` <em>${item.lost ? "plus commandé" : `${item.pct} %`}</em>` : ""}`).join(" · ")}</div>`;
  };
  const stopCard = (row, index, legKm) => `
    <div class="rp-stop is-${row.level}">
      <div class="rp-num">${index}</div>
      <div class="rp-main">
        <div class="rp-line1"><span class="rp-pill is-${row.level}">${esc(levelText(row))}</span><strong>${esc(row.client.name || "")}</strong><span class="rp-city">${esc(city(row))}</span>${legKm ? `<span class="rp-leg">+${legKm} km</span>` : ""}</div>
        <div class="rp-line2">
          <div class="rp-fact"><span>Sans commande</span><strong>${esc(daysText(row))}</strong></div>
          <div class="rp-fact rp-fact-wide"><span>CA ce mois / habituel</span>${monthBar(row)}</div>
          <div class="rp-fact"><span>CA ${now.getFullYear()}</span><strong>${esc(relanceCurrency(row.ca2026))}</strong>${trend(row)}</div>
        </div>
        ${propose(row)}
      </div>
    </div>`;
  const toursHtml = tours.length ? tours.map((tour, index) => `
    <section class="rp-tour">
      <div class="rp-tour-head">
        <div><span class="rp-tour-tag">Tournée ${index + 1}</span><h3>${esc(relanceTourZone(tour))}</h3></div>
        <div class="rp-tour-kpis"><span><b>${tour.stops.length}</b> clients</span><span><b>≈ ${tour.km} km</b> ${tour.fromHome ? "aller-retour domicile" : tour.overnight ? "sur place (nuit)" : "entre clients"}</span><span><b>${esc(relanceCurrency(tour.stake))}</b> CA mensuel en jeu</span>${tour.urgent ? `<span class="is-urgent"><b>${tour.urgent}</b> urgent${tour.urgent > 1 ? "s" : ""}</span>` : ""}</div>
      </div>
      ${(tour.dayPlan || [{ start: 0, end: tour.stops.length }]).map((day, dayIndex, plan) => `
        ${plan.length > 1 ? `<div class="rp-day"><b>Jour ${dayIndex + 1}</b> · ${day.end - day.start} clients · ≈ ${day.km} km</div>` : ""}
        ${tour.stops.slice(day.start, day.end).map((stop, offset) => stopCard(stop.row, day.start + offset + 1, stop.legKm)).join("")}
        ${dayIndex < plan.length - 1 ? `<div class="rp-night">Nuit sur place vers ${esc(tour.stops[day.end - 1].row.client.deliveryCity || tour.stops[day.end - 1].row.client.billingCity || "")}</div>` : ""}`).join("")}
    </section>`).join("") : `<p class="rp-empty">Pas assez de clients proches les uns des autres pour proposer une tournée.</p>`;
  const extraRows = isolated.concat(noGps);
  const extraHtml = extraRows.length ? `
    <section class="rp-block">
      <h2>Clients hors tournée</h2>
      <p class="rp-sub">Trop éloignés des autres clients à relancer (plus de ${RELANCE_TOUR.maxLegKm} km) ou sans localisation : à relancer par téléphone ou à ajouter à une tournée existante.</p>
      ${extraRows.sort((a, b) => b.priority - a.priority).map((row, index) => stopCard(row, index + 1, 0)).join("")}
    </section>` : "";
  const summaryRows = rows.slice().sort((a, b) => (a.orderedThisMonth === b.orderedThisMonth ? 0 : a.orderedThisMonth ? 1 : -1) || b.priority - a.priority);
  const tableHtml = `
    <section class="rp-block">
      <h2>Tous les clients par priorité</h2>
      <table class="rp-table">
        <thead><tr><th>Priorité</th><th>Client</th><th>Ville</th><th>Sans cde</th><th>CA mois / habituel</th><th>Année</th></tr></thead>
        <tbody>${summaryRows.map((row) => `<tr><td><span class="rp-pill is-${row.level}">${esc(levelText(row))}</span></td><td><b>${esc(row.client.name || "")}</b></td><td>${esc(city(row))}</td><td>${esc(daysText(row))}</td><td>${monthBar(row)}</td><td>${trend(row) || "—"}</td></tr>`).join("")}</tbody>
      </table>
    </section>`;
  return `
  <div class="rp-doc">
    <style>
      .rp-doc { width: 680px; margin: 0; padding: 0 4px; color: #111827; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.35; background: #fff; }
      .rp-doc * { box-sizing: border-box; }
      .rp-head { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 10px; border-bottom: 3px solid #e30613; }
      .rp-head h1 { margin: 2px 0 4px; font-size: 24px; }
      .rp-kicker { color: #e30613; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
      .rp-head img { height: 46px; }
      .rp-meta { color: #6b7280; font-size: 12px; }
      .rp-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0; }
      .rp-kpi { padding: 10px; border: 1px solid #e5e7eb; border-radius: 10px; }
      .rp-kpi span { display: block; color: #6b7280; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
      .rp-kpi strong { display: block; margin-top: 3px; font-size: 22px; }
      .rp-kpi small { color: #6b7280; font-size: 10px; }
      .rp-kpi.is-red { background: #16181d; color: #fff; border-color: #16181d; }
      .rp-kpi.is-red span, .rp-kpi.is-red small { color: #d1d5db; }
      .rp-month { padding: 10px 12px; border-radius: 10px; background: #f6f7f8; margin-bottom: 14px; }
      .rp-month-track { position: relative; height: 16px; margin: 8px 0 4px; border-radius: 99px; background: #e5e7eb; }
      .rp-month-track i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 99px; background: ${share >= dayPct ? "#0f7a3d" : "#f59e0b"}; }
      .rp-month-track b { position: absolute; top: -4px; bottom: -4px; width: 2px; background: #e30613; }
      .rp-rules { color: #6b7280; font-size: 10.5px; margin: 0 0 10px; }
      .rp-block h2, .rp-tours-title { margin: 6px 0 4px; font-size: 18px; }
      .rp-sub { margin: 0 0 8px; color: #6b7280; font-size: 11px; }
      .rp-break { page-break-before: always; break-before: page; }
      .rp-tour { margin: 0 0 14px; }
      .rp-tour.rp-unit { margin-bottom: 0; }
      .rp-tour.rp-last { margin-bottom: 14px; }
      .rp-page { padding-bottom: 2px; }
      .rp-page > .rp-tour.rp-cont:first-child .rp-stop { border-top: 1px solid #e5e7eb; }
      .rp-block.rp-cont { margin-top: 0; }
      .rp-tour-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; padding: 8px 12px; border-radius: 10px 10px 0 0; background: #16181d; color: #fff; page-break-inside: avoid; break-inside: avoid; page-break-after: avoid; }
      .rp-tour-head h3 { margin: 2px 0 0; font-size: 16px; }
      .rp-tour-tag { color: #fca5a5; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; }
      .rp-tour-kpis { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; font-size: 11px; color: #d1d5db; }
      .rp-tour-kpis b { color: #fff; }
      .rp-tour-kpis .is-urgent b { color: #fca5a5; }
      .rp-stop { display: flex; gap: 10px; padding: 8px 10px; border: 1px solid #e5e7eb; border-top: 0; border-left: 5px solid #d1d5db; page-break-inside: avoid; break-inside: avoid; }
      .rp-stop.is-urgent { border-left-color: #e30613; }
      .rp-stop.is-relance { border-left-color: #f59e0b; }
      .rp-stop.is-watch { border-left-color: #eab308; }
      .rp-num { flex: 0 0 26px; height: 26px; border-radius: 50%; background: #111827; color: #fff; font-weight: 700; text-align: center; line-height: 26px; font-size: 13px; }
      .rp-main { flex: 1; min-width: 0; }
      .rp-line1 { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .rp-line1 strong { font-size: 14px; }
      .rp-city { color: #4b5563; }
      .rp-leg { margin-left: auto; padding: 1px 7px; border-radius: 99px; background: #eef2ff; color: #3730a3; font-size: 10.5px; font-weight: 700; }
      .rp-pill { display: inline-block; padding: 1px 7px; border-radius: 99px; font-size: 10px; font-weight: 700; text-transform: uppercase; white-space: nowrap; }
      .rp-pill.is-urgent { background: #fde7e9; color: #b8000d; }
      .rp-pill.is-relance { background: #fff4e0; color: #a15c00; }
      .rp-pill.is-watch { background: #fffbea; color: #8a6d00; }
      .rp-pill.is-ok { background: #e9f7ef; color: #0f7a3d; }
      .rp-line2 { display: flex; gap: 14px; margin-top: 5px; }
      .rp-fact span { display: block; color: #9ca3af; font-size: 9.5px; font-weight: 700; text-transform: uppercase; }
      .rp-fact strong { font-size: 13px; }
      .rp-fact-wide { flex: 1; max-width: 230px; }
      .rp-bar { height: 8px; margin-top: 3px; border-radius: 99px; background: #e5e7eb; overflow: hidden; }
      .rp-bar i { display: block; height: 100%; background: #e30613; }
      .rp-bar-txt { margin-top: 2px; font-size: 11px; font-weight: 700; }
      .rp-trend { display: block; font-size: 10.5px; font-weight: 700; text-transform: none !important; color: inherit; }
      .rp-block { margin-top: 14px; }
      .rp-block h2 { page-break-after: avoid; break-after: avoid; }
      .rp-trend.is-down { color: #b8000d; }
      .rp-trend.is-up { color: #0f7a3d; }
      .rp-prod { margin-top: 5px; padding: 4px 8px; border-radius: 6px; background: #f6f7f8; font-size: 11px; }
      .rp-prod.is-recul { background: #fdf1f2; }
      .rp-prod em { color: #b8000d; font-style: normal; font-weight: 700; }
      .rp-table { width: 100%; border-collapse: collapse; font-size: 11px; }
      .rp-table th { padding: 6px 5px; background: #16181d; color: #fff; text-align: left; font-size: 10px; text-transform: uppercase; }
      .rp-table td { padding: 5px; border-bottom: 1px solid #eef0f2; vertical-align: middle; }
      .rp-table tr { page-break-inside: avoid; break-inside: avoid; }
      .rp-table .rp-bar { width: 110px; }
      .rp-empty { color: #6b7280; }
      .rp-day { padding: 6px 12px; background: #eef2ff; color: #3730a3; font-size: 12px; border: 1px solid #e5e7eb; border-top: 0; page-break-after: avoid; break-after: avoid; }
      .rp-night { padding: 5px 12px; background: #f6f7f8; color: #4b5563; font-size: 11.5px; font-style: italic; border: 1px solid #e5e7eb; border-top: 0; }
    </style>
    <div class="rp-head">
      <div>
        <div class="rp-kicker">Relances du mois · ${esc(monthName)}</div>
        <h1>${esc(sectorLabel)}</h1>
        <div class="rp-meta">Édité le ${esc(now.toLocaleDateString("fr-FR"))} · ${esc(currentUser?.name || "")}</div>
      </div>
      <img src="assets/schuller-logo.png" alt="" />
    </div>
    <div class="rp-kpis">
      <div class="rp-kpi"><span>Clients actifs</span><strong>${scoped.length}</strong><small>dans le portefeuille</small></div>
      <div class="rp-kpi"><span>Ont commandé</span><strong>${ordered.length}</strong><small>${share} % des clients</small></div>
      <div class="rp-kpi"><span>À relancer</span><strong>${todoAll.length}</strong><small>dont ${urgentAll.length} urgent${urgentAll.length > 1 ? "s" : ""} (+60 j)</small></div>
      <div class="rp-kpi is-red"><span>CA à aller chercher</span><strong>${esc(relanceCurrency(stake))}</strong><small>CA mensuel habituel</small></div>
    </div>
    <div class="rp-month">
      <strong>Où j'en suis :</strong> ${share} % des clients ont commandé · ${dayPct} % du mois écoulé · ${daysInMonth - now.getDate()} jour(s) restants
      <div class="rp-month-track"><i style="width:${Math.max(share, 2)}%"></i><b style="left:${dayPct}%"></b></div>
      <span class="rp-meta">${share >= dayPct ? "Bon rythme : continuez." : `En retard : environ ${Math.max(0, Math.ceil((dayPct / 100) * scoped.length) - ordered.length)} client(s) de plus devraient déjà avoir commandé.`}</span>
    </div>
    <h2 class="rp-tours-title">Tournées proposées</h2>
    <p class="rp-rules">Tournées sur ${pdfDays} jour${pdfDays > 1 ? "s" : ""} maximum : jusqu'à ${RELANCE_TOUR.maxStops} clients par jour, moins de ${RELANCE_TOUR.maxLegKm} km entre deux clients, ${RELANCE_TOUR.maxTourKm} km maximum par jour${pdfHome ? `, départ et retour au domicile (${esc(pdfHome.city || "")}) ; les clients trop loin pour un aller-retour dans la journée sont regroupés en déplacements avec nuit sur place` : " (hors trajet depuis le domicile)"} (distances routières estimées). Tournées classées par CA en jeu ; dans chaque tournée, les clients sont dans l'ordre de passage.</p>
    ${toursHtml}
    ${extraHtml}
    ${tableHtml}
  </div>`;
}

// Découpe le document en pages A4 complètes : un client, une ligne de tableau ou un en-tête de tournée
// n'est jamais coupé ; l'en-tête d'une tournée reste avec son premier client.
const RELANCE_PDF_PAGE_PX = 955;
function paginateRelancePdf(holder) {
  const document = holder.ownerDocument;
  const doc = holder.querySelector(".rp-doc");
  const style = doc.querySelector("style");
  if (style) holder.insertBefore(style, doc);
  const sources = [...doc.children];
  doc.remove();
  const pages = [];
  let page = null;
  const newPage = () => {
    page = document.createElement("div");
    page.className = "rp-doc rp-page";
    holder.appendChild(page);
    pages.push(page);
  };
  const fits = () => page.offsetHeight <= RELANCE_PDF_PAGE_PX;
  let keepPrev = null;
  const add = (node, keepWithNext = false) => {
    if (!page) newPage();
    page.appendChild(node);
    if (!fits() && page.childElementCount > 1) {
      page.removeChild(node);
      const carry = keepPrev && keepPrev.parentNode === page && page.childElementCount > 1 ? keepPrev : null;
      if (carry) page.removeChild(carry);
      newPage();
      if (carry) page.appendChild(carry);
      page.appendChild(node);
    }
    keepPrev = keepWithNext ? node : null;
  };
  const wrap = (className, children) => {
    const el = document.createElement("section");
    el.className = className;
    children.forEach((child) => el.appendChild(child));
    return el;
  };
  for (let index = 0; index < sources.length; index += 1) {
    const child = sources[index];
    if (child.matches("h2.rp-tours-title")) {
      const rules = sources[index + 1]?.matches("p.rp-rules") ? sources[(index += 1)] : null;
      add(wrap("rp-titlebox", rules ? [child, rules] : [child]), true);
    } else if (child.matches("section.rp-tour")) {
      const head = child.querySelector(".rp-tour-head");
      const items = [...child.children].filter((item) => item !== head);
      const firstCount = items[0]?.classList.contains("rp-day") ? 2 : 1;
      add(wrap("rp-tour rp-unit", [head, ...items.slice(0, firstCount)].filter(Boolean)));
      const rest = items.slice(firstCount);
      rest.forEach((item, itemIndex) => add(wrap(`rp-tour rp-unit rp-cont${itemIndex === rest.length - 1 ? " rp-last" : ""}`, [item]), item.classList.contains("rp-day")));
    } else if (child.matches("section.rp-block") && child.querySelector("table")) {
      const title = child.querySelector("h2");
      const table = child.querySelector("table");
      const thead = table.querySelector("thead");
      const rows = [...table.querySelectorAll("tbody tr")];
      const newTable = () => {
        const t = document.createElement("table");
        t.className = "rp-table";
        t.appendChild(thead.cloneNode(true));
        t.appendChild(document.createElement("tbody"));
        return t;
      };
      let current = newTable();
      add(wrap("rp-block rp-unit", [title, current]));
      rows.forEach((row, rowIndex) => {
        current.tBodies[0].appendChild(row);
        if (!fits() && (rowIndex > 0 || current.tBodies[0].rows.length > 1)) {
          current.tBodies[0].removeChild(row);
          newPage();
          current = newTable();
          current.tBodies[0].appendChild(row);
          page.appendChild(wrap("rp-block rp-unit", [current]));
        }
      });
    } else if (child.matches("section.rp-block")) {
      const title = child.querySelector("h2");
      const sub = child.querySelector(".rp-sub");
      const stops = [...child.querySelectorAll(".rp-stop")];
      add(wrap("rp-block rp-unit", [title, sub, stops[0]].filter(Boolean)));
      stops.slice(1).forEach((stop) => add(wrap("rp-block rp-unit rp-cont", [stop])));
    } else {
      add(child);
    }
  }
  return pages;
}

async function exportRelancePdf() {
  const fromTours = !document.querySelector("#tourView")?.classList.contains("is-hidden");
  const status = document.querySelector(fromTours ? "#tpStatus" : "#relanceExportStatus");
  const button = document.querySelector(fromTours ? "#tpPdf" : "#relanceExport");
  const buttonLabel = button?.textContent || "PDF";
  if (!(relanceExportState.rows || []).length) {
    if (status) status.textContent = "Aucun client dans la liste affichée : changez le filtre ou le secteur.";
    return;
  }
  if (button) { button.disabled = true; button.textContent = "Création du PDF…"; }
  if (status) status.textContent = "";
  try {
    if (!clientArticleStats360?.available) await loadClientArticleStatsFromDrive().catch(() => {});
    // Rendu dans une page isolée (iframe) : le PDF ne recopie pas tout le CRM à chaque page,
    // ce qui le rend rapide aussi sous Firefox et sur tablette.
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:820px;height:1200px;border:0;visibility:hidden;";
    const html = buildRelancePdfHtml(relanceExportState);
    const base = new URL(".", location.href).href;
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><base href="${base}"></head><body style="margin:0;background:#fff"><div id="rpHolder">${html}</div><script src="assets/vendor/html2pdf.bundle.min.js"><\/script></body></html>`;
    const loaded = new Promise((resolve, reject) => {
      frame.onload = resolve;
      setTimeout(() => reject(new Error("Le module PDF met trop de temps à se charger.")), 20000);
    });
    document.body.appendChild(frame);
    const sectorName = currentUser?.role === "admin" && relanceExportState.sector !== "all" ? relanceExportState.sector : (currentUser?.role === "admin" ? "Tous secteurs" : (currentUser?.sectors || []).join(" + "));
    try {
      await loaded;
      const win = frame.contentWindow;
      const holder = win.document.getElementById("rpHolder");
      for (let tries = 0; !win.html2pdf && tries < 100; tries += 1) await new Promise((resolve) => setTimeout(resolve, 100));
      if (!win.html2pdf) throw new Error("Module PDF indisponible. Vérifiez la connexion puis réessayez.");
      const logo = holder.querySelector(".rp-doc img");
      if (logo && !logo.complete) await Promise.race([new Promise((resolve) => { logo.onload = resolve; logo.onerror = resolve; }), new Promise((resolve) => setTimeout(resolve, 2000))]);
      const pages = paginateRelancePdf(holder);
      if (button) button.textContent = `Création du PDF (${pages.length} pages)…`;
      const options = {
        margin: [10, 10, 12, 10],
        filename: `Tournees relances - ${String(sectorName || "secteur").replace(/[\\/:*?"<>|]+/g, "-")} - ${todayInputDate()}.pdf`,
        image: { type: "jpeg", quality: 0.92 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0, logging: false },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: [] },
      };
      // Une page A4 = un rendu séparé : aucune coupure, même pour 20 pages.
      // Options recréées dans la page isolée (sinon html2pdf rejette les tableaux venant de la page principale).
      let worker = win.html2pdf().set(win.JSON.parse(JSON.stringify(options))).from(pages[0]).toPdf();
      pages.slice(1).forEach((page) => {
        worker = worker.get("pdf").then((pdf) => { pdf.addPage(); }).from(page).toContainer().toCanvas().toPdf();
      });
      // Téléchargement depuis la page principale (le nom du fichier est perdu si l'iframe télécharge elle-même).
      const blob = await worker.outputPdf("blob");
      const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = options.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setTimeout(() => frame.remove(), 3000);
    }
    if (status) status.textContent = "PDF téléchargé.";
  } catch (error) {
    if (status) status.textContent = error.message || "Export impossible.";
  } finally {
    if (button) { button.disabled = false; button.textContent = buttonLabel; }
  }
}

function openRelanceTab() {
  renderRelance();
  if (!relanceDataPromise) {
    relanceDataPromise = Promise.allSettled([
      deliveryOrderHistoryLoaded ? Promise.resolve() : loadDeliveryOrderHistory(),
      clientArticleStats360?.available ? Promise.resolve() : loadClientArticleStatsFromDrive(),
      monthClientRevenue.loaded ? Promise.resolve() : loadDashboardStatsFromDrive(),
    ]).finally(() => { relanceDataPromise = null; renderRelance(); });
  }
}

function isRelanceNote(note) {
  return note?.source === "relance" || String(note?.text || "").startsWith("Relance commande du mois (onglet Relances clients)");
}

// Ouvre l'onglet Historique commandes filtre sur le client et deplie directement
// le bon de livraison demande.
function openDeliveryOrderInHistory(number, clientCode) {
  setActiveTab("history");
  if (historySearch) historySearch.value = clientCode || number || "";
  const reveal = () => {
    renderDeliveryOrderHistory();
    const card = deliveryHistoryList?.querySelector(`[data-delivery-number="${CSS.escape(number)}"]`);
    if (!card) return false;
    card.open = true;
    card.classList.add("is-highlighted");
    requestAnimationFrame(() => card.scrollIntoView({ behavior: "smooth", block: "start" }));
    setTimeout(() => card.classList.remove("is-highlighted"), 2600);
    return true;
  };
  if (!reveal()) loadDeliveryOrderHistory().then(reveal);
}

function undoRelance(noteId) {
  if (!currentUser) return;
  const notes = getStoredNotes();
  const note = notes.find((item) => item.id === noteId && item.userId === currentUser.id && isRelanceNote(item));
  if (!note) return;
  saveStoredNotes(notes.filter((item) => item.id !== noteId));
  recordActivity("Relance client annulée", `${note.clientName} (${note.clientCode})`);
  renderRelance();
}

// Produits habituels du client (fichier "Articles par client") : CA de l'annee
// en cours face a l'an dernier, article par article.
function renderRelanceProducts(code) {
  const block = Object.values(clientArticleStats360?.byClient || {}).find((item) => relanceClientKey(item?.summary?.clientCode) === relanceClientKey(code));
  const articles = (block?.topArticles || [])
    .filter((article) => (Number(article.ca2025) || 0) > 0 || (Number(article.ca2026) || 0) > 0)
    .sort((a, b) => Math.max(Number(b.ca2025) || 0, Number(b.ca2026) || 0) - Math.max(Number(a.ca2025) || 0, Number(a.ca2026) || 0))
    .slice(0, 12);
  if (!articles.length) {
    return `<p class="relance-products-empty">${clientArticleStats360?.available ? "Aucun article trouvé pour ce client dans le fichier Articles par client." : "Fichier Articles par client en cours de chargement…"}</p>`;
  }
  const year = new Date().getFullYear();
  const rowsHtml = articles.map((article) => {
    const now = Number(article.ca2026) || 0;
    const before = Number(article.ca2025) || 0;
    const qtyNow = Number(article.quantity2026) || 0;
    const qtyBefore = Number(article.quantity2025) || 0;
    const ratio = before > 0 ? now / before : (now > 0 ? 1 : 0);
    const pct = Math.round(ratio * 100);
    const state = before > 0 && now <= 0 ? "lost" : before <= 0 ? "new" : ratio > 1.02 ? "up" : ratio >= 0.98 ? "stable" : ratio >= 0.7 ? "mid" : "down";
    const stateLabel = { lost: "Plus commandé", new: "Nouveau", up: "Progression", stable: "Stable", mid: "Un peu en retrait", down: "En baisse" }[state];
    const delta = before > 0 ? `${pct - 100 > 0 ? "+" : ""}${pct - 100} %` : "";
    return `
      <div class="relance-product is-${state}">
        <div class="relance-product-name"><strong>${escapeHtml(article.articleCode || "")}</strong><span>${escapeHtml(article.articleName || "")}</span></div>
        <div class="relance-product-qty"><strong>${escapeHtml(formatNumber(qtyNow))}</strong><span>/ ${escapeHtml(formatNumber(qtyBefore))}</span></div>
        <div class="relance-product-figures"><strong>${escapeHtml(relanceCurrency(now))}</strong><span>/ ${escapeHtml(relanceCurrency(before))}</span></div>
        <div class="relance-product-level">
          <div class="relance-product-bar" aria-hidden="true"><i style="width:${Math.min(100, before > 0 ? pct : 100)}%"></i></div>
          <span class="relance-product-state">${escapeHtml(stateLabel)}${delta ? ` · ${escapeHtml(delta)}` : ""}</span>
        </div>
      </div>`;
  }).join("");
  return `
    <div class="relance-products-head"><span>Article</span><span>Quantité ${year} / ${year - 1}</span><span>CA ${year} / ${year - 1}</span><span>Niveau</span></div>
    ${rowsHtml}
    <p class="relance-products-note">CA cumulé de l'année en cours comparé à l'an dernier (fichier ${escapeHtml(clientArticleStats360?.sourceFile || "Articles par client")}). Les articles en rouge sont à proposer en priorité.</p>`;
}

function toggleRelanceProducts(button) {
  const code = button.dataset.relanceProducts;
  const panel = button.parentElement?.querySelector(`[data-relance-products-panel="${CSS.escape(code)}"]`);
  if (!panel) return;
  const open = panel.classList.contains("is-hidden");
  if (open) panel.innerHTML = renderRelanceProducts(code);
  panel.classList.toggle("is-hidden", !open);
  button.setAttribute("aria-expanded", String(open));
  button.classList.toggle("is-open", open);
  if (open && !clientArticleStats360?.available) {
    loadClientArticleStatsFromDrive().then(() => { if (!panel.classList.contains("is-hidden")) panel.innerHTML = renderRelanceProducts(code); });
  }
}

function markRelanceDone(code) {
  const client = allClients.find((item) => item.code === code);
  if (!client || !currentUser) return;
  const notes = getStoredNotes();
  const now = new Date().toISOString();
  notes.push({
    id: `note-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    userId: currentUser.id,
    userName: currentUser.name,
    clientCode: client.code,
    clientName: client.name,
    clientSector: client.sector,
    date: todayInputDate(),
    text: "Relance commande du mois (onglet Relances clients).",
    source: "relance",
    reminderDate: "",
    reminderText: "",
    reminderDone: false,
    reminderDoneAt: "",
    createdAt: now,
    updatedAt: now,
  });
  saveStoredNotes(notes);
  recordActivity("Relance client faite", `${client.name} (${client.code})`);
  renderRelance();
}

document.querySelector("#relanceList")?.addEventListener("click", (event) => {
  const openCode = event.target.closest("[data-relance-open]")?.dataset.relanceOpen;
  if (openCode) { openDirectionClient(openCode); return; }
  const doneCode = event.target.closest("[data-relance-done]")?.dataset.relanceDone;
  if (doneCode) { markRelanceDone(doneCode); return; }
  const lastOrderButton = event.target.closest("[data-relance-last-order]");
  if (lastOrderButton) { openDeliveryOrderInHistory(lastOrderButton.dataset.relanceLastOrder, lastOrderButton.dataset.relanceClientCode); return; }
  const undoId = event.target.closest("[data-relance-undo]")?.dataset.relanceUndo;
  if (undoId) { undoRelance(undoId); return; }
  const productsButton = event.target.closest("[data-relance-products]");
  if (productsButton) toggleRelanceProducts(productsButton);
});
["#relanceSearch", "#relanceStatus", "#relanceSort", "#relanceSector"].forEach((selector) => {
  document.querySelector(selector)?.addEventListener(selector === "#relanceSearch" ? "input" : "change", renderRelance);
});
document.querySelector("#relanceExport")?.addEventListener("click", exportRelancePdf);
document.querySelector("#relanceRefresh")?.addEventListener("click", () => {
  const button = document.querySelector("#relanceRefresh");
  if (button) button.disabled = true;
  Promise.allSettled([loadDeliveryOrderHistory(true), loadDashboardStatsFromDrive({ force: true })])
    .finally(() => { if (button) button.disabled = false; renderRelance(); });
});

// ===== Onglet Tournées v2 (10/11/2026) =====================================================
// Les tournées sont proposées à partir de TOUS les clients actifs du secteur (groupes géographiques
// stables d'un mois à l'autre), puis chaque client affiche en direct où il en est ce mois-ci :
// commandé ou non, CA du mois / habituel, produits à reproposer. Les tournées enregistrées sont
// partagées par secteur (admin + commercial) et se mettent à jour à chaque ouverture de l'onglet.
const tourPlan = { sector: "", mode: "proposed", days: 3, openKey: "", saved: [], homes: {}, savedLoaded: false, savedLocal: false, dataPromise: null, cache: null, map: null, layer: null };
const TOUR_PLAN_COLORS = ["#e30613", "#2563eb", "#0f766e", "#9333ea", "#ea580c", "#0891b2", "#be185d", "#4d7c0f", "#b45309", "#1e40af"];
const tourPlanLocalKey = "schullerTourPlansV2";

function tourPlanSectors() {
  const sectors = new Set();
  (relancePortfolio() || []).forEach((client) => { if (client.sector) sectors.add(client.sector); });
  return [...sectors].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
}

function tourPlanRows() {
  const isAdmin = currentUser?.role === "admin";
  const rows = buildRelanceRows().filter((row) => row.active && !isInternalRelanceClient(row.client));
  if (!isAdmin) return rows;
  return rows.filter((row) => row.client.sector === tourPlan.sector);
}

function tourPlanSectorKey() {
  return currentUser?.role === "admin" ? tourPlan.sector : ((currentUser?.sectors || [])[0] || "");
}

function tourPlanHome() {
  const homes = tourPlan.homes || {};
  if (currentUser?.role === "admin") return homes[tourPlan.sector] || null;
  return (currentUser?.sectors || []).map((sector) => homes[sector]).find(Boolean) || null;
}

function tourPlanStatus(row) {
  if (row.orderedThisMonth) return { key: "ok", label: "Commandé ce mois" };
  return { key: row.level, label: relanceLevelLabel(row) };
}

function tourPlanBuildTour(rows, meta, fromHome = null, days = 1) {
  const home = fromHome ? { lat: Number(fromHome.lat), lng: Number(fromHome.lng) } : null;
  const points = rows.map((row) => getClientCoordinates(row.client));
  const legs = points.map((point, index) => {
    if (!point) return 0;
    if (index === 0) return home ? Math.round(relanceRoadKm(home, point)) : 0;
    return points[index - 1] ? Math.round(relanceRoadKm(points[index - 1], point)) : 0;
  });
  const lastPoint = [...points].reverse().find(Boolean);
  const backKm = home && lastPoint ? Math.round(relanceRoadKm(lastPoint, home)) : 0;
  const todo = rows.filter((row) => !row.orderedThisMonth);
  const dayPlan = relanceDayPlan(legs, backKm, days);
  return {
    ...meta,
    fromHome: Boolean(home),
    backKm,
    dayPlan,
    stops: rows.map((row, index) => ({ row, legKm: legs[index] })),
    km: legs.reduce((sum, value) => sum + value, 0) + backKm,
    todo: todo.length,
    ordered: rows.length - todo.length,
    urgent: todo.filter((row) => row.level === "urgent").length,
    stake: todo.reduce((sum, row) => sum + (row.monthlyAverage || 0), 0),
  };
}

function tourPlanCompute() {
  const rows = tourPlanRows();
  const stableWeight = (row) => Math.round(row.monthlyAverage || (row.ca2025 || 0) / 12 || 0);
  const home = tourPlanHome();
  const days = tourPlan.days || 3;
  const { tours, isolated, noGps } = buildRelanceTours(rows, stableWeight, home, days);
  const proposed = tours.map((tour) => {
    const zone = relanceTourZone(tour);
    return tourPlanBuildTour(tour.stops.map((stop) => stop.row), { key: `p${days}:${tour.stops.map((stop) => stop.row.client.code).sort().join(",")}`, name: zone, zone, kind: "proposed", overnight: tour.overnight, days }, tour.fromHome ? home : null, days);
  }).sort((a, b) => Number(a.overnight) - Number(b.overnight) || b.stake - a.stake || b.todo - a.todo);
  let dayIndex = 0;
  let tripIndex = 0;
  proposed.forEach((tour, index) => {
    const nbDays = tour.dayPlan.length;
    tour.label = tour.overnight ? `Déplacement ${(tripIndex += 1)} · nuits sur place` : `Tournée ${(dayIndex += 1)} · ${nbDays} jour${nbDays > 1 ? "s" : ""}`;
    tour.color = TOUR_PLAN_COLORS[index % TOUR_PLAN_COLORS.length];
  });
  const byCode = new Map(buildRelanceRows().filter((row) => !isInternalRelanceClient(row.client)).map((row) => [String(row.client.code), row]));
  const sectorKey = tourPlanSectorKey();
  const saved = tourPlan.saved
    .filter((tour) => currentUser?.role !== "admin" || !tour.sector || tour.sector === tourPlan.sector)
    .map((tour, index) => {
      const tourRows = tour.codes.map((code) => byCode.get(String(code))).filter(Boolean);
      const built = tourPlanBuildTour(tourRows, { key: `s:${tour.id}`, id: tour.id, name: tour.name, kind: "saved", missing: tour.codes.length - tourRows.length, sector: tour.sector || sectorKey, days: Number(tour.days) || 1 }, (tour.fromHome !== false && home && tourRows.every((row) => { const point = getClientCoordinates(row.client); return !point || 2 * relanceRoadKm(home, point) <= RELANCE_TOUR.maxTourKm * (Number(tour.days) || 1); })) ? home : null, Number(tour.days) || 1);
      built.label = tour.name;
      built.color = TOUR_PLAN_COLORS[index % TOUR_PLAN_COLORS.length];
      return built;
    });
  const extra = isolated.concat(noGps);
  return { rows, proposed, saved, extra, home };
}

function tourPlanMonthBar(row) {
  const pct = row.monthlyAverage > 0 ? Math.min(100, Math.round((row.monthRevenue / row.monthlyAverage) * 100)) : (row.monthRevenue > 0 ? 100 : 0);
  return `<div class="tp-bar"><i style="width:${pct}%"></i></div><small>${escapeHtml(relanceCurrency(row.monthRevenue))} / ${escapeHtml(relanceCurrency(row.monthlyAverage))}</small>`;
}

function tourPlanStopHtml(stop, index) {
  const row = stop.row;
  const client = row.client;
  const status = tourPlanStatus(row);
  const trend = row.ca2025 > 0 ? Math.round((row.ca2026 / row.ca2025 - 1) * 100) : null;
  const products = row.orderedThisMonth ? { items: [] } : relanceProductsToPropose(client.code);
  const city = `${client.deliveryCity || client.billingCity || ""}${client.deliveryZip || client.billingZip ? ` (${client.deliveryZip || client.billingZip})` : ""}`;
  return `
    <article class="tp-stop is-${status.key}">
      <span class="tp-stop-num">${status.key === "ok" ? "✓" : index + 1}</span>
      <div class="tp-stop-main">
        <div class="tp-stop-head">
          <strong>${escapeHtml(client.name || "")}</strong>
          ${stop.legKm ? `<span class="tp-leg">+${stop.legKm} km${index === 0 && stop.fromHome ? " depuis le domicile" : ""}</span>` : ""}
        </div>
        <div class="tp-stop-sub"><span class="tp-pill is-${status.key}">${escapeHtml(status.label)}</span><span>${escapeHtml(city)}</span>${row.last ? `<span>· ${row.days} j sans commande</span>` : ""}</div>
        <div class="tp-stop-facts">
          <div><span>CA ce mois / habituel</span>${tourPlanMonthBar(row)}</div>
          <div><span>CA ${new Date().getFullYear()}</span><b>${escapeHtml(relanceCurrency(row.ca2026))}</b>${trend != null ? `<em class="${trend < 0 ? "is-down" : "is-up"}">${trend > 0 ? "+" : ""}${trend} % vs ${new Date().getFullYear() - 1}</em>` : ""}</div>
        </div>
        ${products.items.length ? `<div class="tp-products ${products.kind === "recul" ? "is-recul" : ""}"><b>${products.kind === "recul" ? "À reproposer" : "Habituel"}</b>${products.items.map((item) => `<span>${escapeHtml(item.code)} ${escapeHtml(item.name)}${products.kind === "recul" ? ` <em>${item.lost ? "plus commandé" : `${item.pct} %`}</em>` : ""}</span>`).join("")}</div>` : ""}
        <div class="tp-stop-actions">
          <button class="ghost-button compact" type="button" data-tp-waze="${escapeHtml(client.code || "")}">Waze</button>
          <button class="ghost-button compact" type="button" data-tp-plans="${escapeHtml(client.code || "")}">Plans</button>
          <button class="ghost-button compact" type="button" data-tp-client="${escapeHtml(client.code || "")}">Fiche client</button>
        </div>
      </div>
    </article>`;
}

function tourPlanCardHtml(tour) {
  const open = tourPlan.openKey === tour.key;
  const pct = tour.stops.length ? Math.round((tour.ordered / tour.stops.length) * 100) : 0;
  return `
    <section class="tp-tour${open ? " is-open" : ""}" style="--tp-color:${tour.color}">
      <button class="tp-tour-head" type="button" data-tp-open="${escapeHtml(tour.key)}" aria-expanded="${open}">
        <span class="tp-tour-dot"></span>
        <span class="tp-tour-title"><small>${escapeHtml(tour.kind === "saved" ? "Tournée enregistrée" : tour.label)}</small><strong>${escapeHtml(tour.name)}</strong></span>
        <span class="tp-tour-kpis">
          <span><b>${tour.stops.length}</b> clients</span>
          <span><b>≈ ${tour.km} km</b>${tour.fromHome ? " aller-retour" : tour.overnight ? " sur place" : ""}${tour.dayPlan.length > 1 ? ` · <b>${tour.dayPlan.length} jours</b>` : ""}</span>
          ${tour.todo ? `<span class="is-todo"><b>${tour.todo}</b> à relancer${tour.urgent ? ` · ${tour.urgent} urgent${tour.urgent > 1 ? "s" : ""}` : ""}</span>` : `<span class="is-ok">Tous ont commandé</span>`}
          <span><b>${escapeHtml(relanceCurrency(tour.stake))}</b> en jeu</span>
        </span>
        <span class="tp-tour-progress" title="${tour.ordered} client(s) sur ${tour.stops.length} ont commandé ce mois"><i style="width:${pct}%"></i></span>
      </button>
      ${open ? `
        <div class="tp-tour-body">
          <div class="tp-tour-actions">
            <button class="primary-button compact" type="button" data-tp-gmaps="${escapeHtml(tour.key)}">Itinéraire Google Maps</button>
            <button class="ghost-button compact" type="button" data-tp-waze-first="${escapeHtml(tour.key)}">Waze 1er client</button>
            <div class="tp-day-routes" hidden></div>
            ${tour.kind === "proposed"
              ? `<label class="tp-save"><input type="text" value="${escapeHtml(tour.zone)}" data-tp-name="${escapeHtml(tour.key)}" aria-label="Nom de la tournée" /><button class="ghost-button compact" type="button" data-tp-save="${escapeHtml(tour.key)}">Enregistrer</button></label>`
              : `<button class="ghost-button compact tp-danger" type="button" data-tp-delete="${escapeHtml(tour.id)}">Supprimer</button>`}
          </div>
          ${tour.missing ? `<p class="tp-note">${tour.missing} client(s) de cette tournée ne sont plus dans le portefeuille.</p>` : ""}
          ${tour.fromHome && tourPlan.cache?.home ? `<div class="tp-home-line">🏠 Départ du domicile (${escapeHtml(tourPlan.cache.home.city || "")})</div>` : ""}
          ${tour.dayPlan.map((day, dayIndex) => `
            ${tour.dayPlan.length > 1 ? `<div class="tp-day-line"><b>Jour ${dayIndex + 1}</b><span>${day.end - day.start} client${day.end - day.start > 1 ? "s" : ""} · ≈ ${day.km} km</span></div>` : ""}
            ${tour.stops.slice(day.start, day.end).map((stop, offset) => tourPlanStopHtml({ ...stop, fromHome: tour.fromHome }, day.start + offset)).join("")}
            ${dayIndex < tour.dayPlan.length - 1 ? `<div class="tp-night-line">🛏️ Nuit sur place, vers ${escapeHtml(tour.stops[day.end - 1].row.client.deliveryCity || tour.stops[day.end - 1].row.client.billingCity || "")}</div>` : ""}`).join("")}
          ${tour.fromHome && tourPlan.cache?.home ? `<div class="tp-home-line">🏠 Retour au domicile · ${tour.backKm} km</div>` : ""}
        </div>` : ""}
    </section>`;
}

function tourPlanEnsureMap() {
  const el = document.querySelector("#tpMap");
  if (!el || !window.L) return false;
  if (tourPlan.map) return true;
  tourPlan.map = L.map(el, { scrollWheelZoom: true }).setView([46.7, 2.4], 6);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap" }).addTo(tourPlan.map);
  tourPlan.layer = L.layerGroup().addTo(tourPlan.map);
  return true;
}

function tourPlanRenderMap(tours) {
  if (!tourPlanEnsureMap()) return;
  tourPlan.layer.clearLayers();
  const openTour = tours.find((tour) => tour.key === tourPlan.openKey);
  const shown = openTour ? [openTour] : tours;
  const bounds = [];
  const home = tourPlan.cache?.home;
  if (home && Number.isFinite(Number(home.lat))) {
    const homeIcon = L.divIcon({ className: "tp-marker-wrap", html: '<span class="tp-home-marker">🏠</span>', iconSize: [30, 30], iconAnchor: [15, 15] });
    L.marker([Number(home.lat), Number(home.lng)], { icon: homeIcon, zIndexOffset: 1000 }).bindTooltip(`Domicile · ${escapeHtml(home.city || "")}`, { direction: "top" }).addTo(tourPlan.layer);
    if (openTour?.fromHome) bounds.push([Number(home.lat), Number(home.lng)]);
  }
  shown.forEach((tour) => {
    const line = tour.fromHome && home ? [[Number(home.lat), Number(home.lng)]] : [];
    tour.stops.forEach((stop, index) => {
      const point = getClientCoordinates(stop.row.client);
      if (!point) return;
      line.push([point.lat, point.lng]);
      bounds.push([point.lat, point.lng]);
      const status = tourPlanStatus(stop.row);
      const icon = L.divIcon({
        className: "tp-marker-wrap",
        html: `<span class="tp-marker is-${status.key}" style="--tp-color:${tour.color}">${openTour ? (status.key === "ok" ? "✓" : index + 1) : ""}</span>`,
        iconSize: openTour ? [28, 28] : [14, 14],
        iconAnchor: openTour ? [14, 14] : [7, 7],
      });
      L.marker([point.lat, point.lng], { icon })
        .bindTooltip(`${escapeHtml(stop.row.client.name || "")} · ${escapeHtml(status.label)}`, { direction: "top" })
        .on("click", () => { if (!openTour) { tourPlan.openKey = tour.key; renderTourPlan(); } })
        .addTo(tourPlan.layer);
    });
    if (tour.fromHome && home && line.length > 1) line.push([Number(home.lat), Number(home.lng)]);
    if (line.length > 1) L.polyline(line, { color: tour.color, weight: openTour ? 4 : 3, opacity: openTour ? 0.85 : 0.55, dashArray: openTour ? null : "6 6" }).addTo(tourPlan.layer);
  });
  setTimeout(() => {
    tourPlan.map.invalidateSize();
    if (bounds.length === 1) tourPlan.map.setView(bounds[0], 12);
    else if (bounds.length > 1) tourPlan.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
  }, 60);
}

function renderTourPlan() {
  const root = document.querySelector("#tpList");
  if (!root || !currentUser) return;
  const isAdmin = currentUser.role === "admin";
  const sectorSelect = document.querySelector("#tpSector");
  document.querySelector("#tpSectorField")?.classList.toggle("is-hidden", !isAdmin);
  if (isAdmin && sectorSelect) {
    const sectors = tourPlanSectors();
    if (!sectors.includes(tourPlan.sector)) tourPlan.sector = sectors[0] || "";
    sectorSelect.innerHTML = sectors.map((sector) => `<option value="${escapeHtml(sector)}"${sector === tourPlan.sector ? " selected" : ""}>${escapeHtml(typeof directionCommercialLabel === "function" ? directionCommercialLabel(sector) : sector)}</option>`).join("");
  }
  const loading = !monthClientRevenue.loaded || !deliveryOrderHistoryLoaded || !clientArticleStats360?.available;
  const data = tourPlanCompute();
  tourPlan.cache = data;
  const list = tourPlan.mode === "saved" ? data.saved : data.proposed;
  document.querySelector("#tpModeProposed")?.classList.toggle("is-active", tourPlan.mode === "proposed");
  document.querySelector("#tpModeSaved")?.classList.toggle("is-active", tourPlan.mode === "saved");
  const proposedCount = document.querySelector("#tpProposedCount");
  if (proposedCount) proposedCount.textContent = String(data.proposed.length);
  const savedCount = document.querySelector("#tpSavedCount");
  if (savedCount) savedCount.textContent = String(data.saved.length);
  const todo = data.rows.filter((row) => !row.orderedThisMonth);
  const summary = document.querySelector("#tpSummary");
  if (summary) summary.innerHTML = `
    <span><b>${data.rows.length}</b> clients actifs</span>
    <span><b>${data.rows.length - todo.length}</b> ont commandé ce mois</span>
    <span class="is-todo"><b>${todo.length}</b> à relancer</span>
    <span><b>${escapeHtml(relanceCurrency(todo.reduce((sum, row) => sum + (row.monthlyAverage || 0), 0)))}</b> CA en jeu</span>
    ${data.home ? `<span>🏠 Départ et retour : <b>${escapeHtml(data.home.city || "domicile")}</b></span>` : `<span class="tp-loading">Domicile du commercial non renseigné : tournées calculées entre clients</span>`}
    ${loading ? '<span class="tp-loading">Mise à jour des chiffres…</span>' : ""}`;
  if (!list.some((tour) => tour.key === tourPlan.openKey)) tourPlan.openKey = "";
  root.innerHTML = list.length
    ? list.map(tourPlanCardHtml).join("") + (tourPlan.mode === "proposed" && data.extra.length ? `<p class="tp-note">${data.extra.length} client(s) hors tournée : trop éloignés des autres (plus de ${RELANCE_TOUR.maxLegKm} km) ou sans localisation.</p>` : "")
    : `<div class="dashboard-empty">${tourPlan.mode === "saved" ? "Aucune tournée enregistrée pour ce secteur. Ouvrez une tournée proposée et cliquez sur « Enregistrer »." : "Pas de client localisé dans ce secteur."}</div>`;
  if (tourPlan.mode === "saved" && tourPlan.savedLocal) root.insertAdjacentHTML("afterbegin", '<p class="tp-note">Tournées enregistrées sur cet appareil uniquement (serveur non joignable).</p>');
  tourPlanRenderMap(list);
}

async function loadTourPlanSaved() {
  try {
    const result = await postService({ action: "getSavedTours" });
    tourPlan.saved = Array.isArray(result.tours) ? result.tours : [];
    tourPlan.homes = result.homes && typeof result.homes === "object" ? result.homes : {};
    tourPlan.savedLocal = false;
  } catch (error) {
    try { tourPlan.saved = JSON.parse(localStorage.getItem(tourPlanLocalKey) || "[]"); } catch (storageError) { tourPlan.saved = []; }
    tourPlan.savedLocal = true;
  }
  tourPlan.savedLoaded = true;
}

async function saveTourPlan(tour, removeId) {
  const status = document.querySelector("#tpStatus");
  try {
    const result = await postService({ action: "saveSavedTour", ...(tour ? { tour: JSON.stringify(tour) } : {}), ...(removeId ? { removeId } : {}) });
    tourPlan.saved = Array.isArray(result.tours) ? result.tours : tourPlan.saved;
    if (result.homes && typeof result.homes === "object") tourPlan.homes = result.homes;
    tourPlan.savedLocal = false;
    if (status) status.textContent = tour ? `Tournée « ${tour.name} » enregistrée.` : "Tournée supprimée.";
  } catch (error) {
    let list = tourPlan.saved.filter((item) => item.id !== removeId);
    if (tour) list = list.filter((item) => item.id !== tour.id).concat({ ...tour, updatedAt: Date.now() });
    tourPlan.saved = list;
    tourPlan.savedLocal = true;
    try { localStorage.setItem(tourPlanLocalKey, JSON.stringify(list)); } catch (storageError) { /* stockage indisponible */ }
    if (status) status.textContent = tour ? `Tournée « ${tour.name} » enregistrée sur cet appareil.` : "Tournée supprimée.";
  }
  renderTourPlan();
}

function openTourPlanTab(sector) {
  if (sector && sector !== "all") tourPlan.sector = sector;
  renderTourPlan();
  if (!tourPlan.dataPromise) {
    tourPlan.dataPromise = Promise.allSettled([
      deliveryOrderHistoryLoaded ? Promise.resolve() : loadDeliveryOrderHistory(),
      clientArticleStats360?.available ? Promise.resolve() : loadClientArticleStatsFromDrive(),
      monthClientRevenue.loaded ? Promise.resolve() : loadDashboardStatsFromDrive(),
      tourPlan.savedLoaded ? Promise.resolve() : loadTourPlanSaved(),
    ]).finally(() => { tourPlan.dataPromise = null; renderTourPlan(); });
  }
}

function tourPlanFindTour(key) {
  const data = tourPlan.cache || tourPlanCompute();
  return data.proposed.concat(data.saved).find((tour) => tour.key === key) || null;
}

function tourPlanClient(code) {
  return (allClients || []).find((client) => String(client.code) === String(code)) || null;
}

function tourPlanOpenUrl(url) {
  window.open(url, "_blank", "noopener");
}

document.querySelector("#tpList")?.addEventListener("click", (event) => {
  const dayRoute = event.target.closest("[data-tp-gmaps-day]");
  if (dayRoute) {
    const [key, dayIndex] = dayRoute.dataset.tpGmapsDay.split("|");
    const tour = tourPlanFindTour(key);
    const day = tour?.dayPlan[Number(dayIndex)];
    if (!day) return;
    const home = tour.fromHome ? tourPlan.cache?.home : null;
    const addressOf = (stop) => getClientRouteAddress(stop.row.client);
    const stops = tour.stops.slice(day.start, day.end).map(addressOf).filter(Boolean);
    const first = Number(dayIndex) === 0;
    const last = Number(dayIndex) === tour.dayPlan.length - 1;
    const origin = first ? home?.address : addressOf(tour.stops[day.start - 1] || tour.stops[day.start]);
    const destination = last && home?.address ? home.address : stops[stops.length - 1];
    const waypoints = (last && home?.address ? stops : stops.slice(0, -1)).slice(0, 9).join("|");
    tourPlanOpenUrl(`https://www.google.com/maps/dir/?api=1&travelmode=driving${origin ? `&origin=${encodeURIComponent(origin)}` : ""}&destination=${encodeURIComponent(destination)}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}`);
    return;
  }
  const target = event.target.closest("[data-tp-open],[data-tp-gmaps],[data-tp-waze-first],[data-tp-save],[data-tp-delete],[data-tp-waze],[data-tp-plans],[data-tp-client]");
  if (!target) return;
  const d = target.dataset;
  if (d.tpOpen) {
    tourPlan.openKey = tourPlan.openKey === d.tpOpen ? "" : d.tpOpen;
    renderTourPlan();
    if (tourPlan.openKey) requestAnimationFrame(() => target.closest(".tp-tour")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    return;
  }
  if (d.tpGmaps) {
    const tour = tourPlanFindTour(d.tpGmaps);
    // Ordre de passage conservé ; Google Maps accepte jusqu'à 9 étapes + la destination.
    const addresses = (tour?.stops || []).filter((stop) => !stop.row.orderedThisMonth).map((stop) => getClientRouteAddress(stop.row.client)).filter(Boolean).slice(0, 10);
    const all = addresses.length ? addresses : (tour?.stops || []).map((stop) => getClientRouteAddress(stop.row.client)).filter(Boolean).slice(0, 10);
    if (!all.length) return;
    const home = tour.fromHome ? tourPlan.cache?.home : null;
    recordActivity("Tournée Google Maps ouverte", `${tour.name} - ${all.length} client(s)`);
    if (tour.dayPlan.length > 1) {
      // Tournée sur plusieurs jours : un itinéraire par jour (Google Maps accepte 9 étapes par lien).
      const dayButtons = tour.dayPlan.map((day, index) => `<button class="ghost-button compact" type="button" data-tp-gmaps-day="${escapeHtml(tour.key)}|${index}">Jour ${index + 1}</button>`).join("");
      const holder = target.closest(".tp-tour")?.querySelector(".tp-day-routes");
      if (holder) { holder.innerHTML = `<span>Itinéraire du :</span>${dayButtons}`; holder.hidden = false; }
      return;
    }
    if (home?.address) {
      // Départ et retour au domicile, les clients en étapes (9 étapes max dans un lien Google Maps).
      const stops = all.slice(0, 9).join("|");
      tourPlanOpenUrl(`https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${encodeURIComponent(home.address)}&destination=${encodeURIComponent(home.address)}&waypoints=${encodeURIComponent(stops)}`);
      return;
    }
    const destination = all[all.length - 1];
    const waypoints = all.slice(0, -1).join("|");
    tourPlanOpenUrl(`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination)}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}`);
    return;
  }
  if (d.tpWazeFirst) {
    const tour = tourPlanFindTour(d.tpWazeFirst);
    const stop = (tour?.stops || []).find((item) => !item.row.orderedThisMonth) || tour?.stops[0];
    if (stop) openClientWazeByCode(stop.row.client.code);
    return;
  }
  if (d.tpSave) {
    const tour = tourPlanFindTour(d.tpSave);
    if (!tour) return;
    const input = document.querySelector(`[data-tp-name="${CSS.escape(d.tpSave)}"]`);
    const name = (input?.value || tour.zone || "Tournée").trim();
    saveTourPlan({ id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, sector: tourPlanSectorKey(), fromHome: tour.fromHome, days: tour.dayPlan.length, codes: tour.stops.map((stop) => stop.row.client.code) });
    tourPlan.mode = "saved";
    return;
  }
  if (d.tpDelete) {
    const tour = tourPlan.saved.find((item) => item.id === d.tpDelete);
    if (tour && confirm(`Supprimer la tournée « ${tour.name} » ?`)) saveTourPlan(null, d.tpDelete);
    return;
  }
  if (d.tpWaze) { openClientWazeByCode(d.tpWaze); return; }
  if (d.tpPlans) {
    const client = tourPlanClient(d.tpPlans);
    const address = client ? getClientRouteAddress(client) : "";
    if (address) tourPlanOpenUrl(`https://maps.apple.com/?daddr=${encodeURIComponent(address)}&dirflg=d`);
    return;
  }
  if (d.tpClient) openDirectionClient(d.tpClient);
});
document.querySelector("#tpDays")?.addEventListener("change", (event) => { tourPlan.days = Number(event.target.value) || 3; tourPlan.openKey = ""; renderTourPlan(); });
document.querySelector("#tpSector")?.addEventListener("change", (event) => { tourPlan.sector = event.target.value; tourPlan.openKey = ""; renderTourPlan(); });
document.querySelector("#tpModeProposed")?.addEventListener("click", () => { tourPlan.mode = "proposed"; tourPlan.openKey = ""; renderTourPlan(); });
document.querySelector("#tpModeSaved")?.addEventListener("click", () => { tourPlan.mode = "saved"; tourPlan.openKey = ""; renderTourPlan(); });
document.querySelector("#tpRefresh")?.addEventListener("click", () => {
  const button = document.querySelector("#tpRefresh");
  if (button) button.disabled = true;
  Promise.allSettled([loadDeliveryOrderHistory(true), loadDashboardStatsFromDrive({ force: true }), loadTourPlanSaved()])
    .finally(() => { if (button) button.disabled = false; renderTourPlan(); });
});
document.querySelector("#tpPdf")?.addEventListener("click", () => {
  const rows = tourPlanRows();
  relanceExportState = { rows: rows.filter((row) => !row.orderedThisMonth), scoped: rows, sector: currentUser?.role === "admin" ? tourPlan.sector : "all", status: "todo", query: "" };
  exportRelancePdf();
});
document.querySelector("#relanceToTours")?.addEventListener("click", () => {
  const sector = document.querySelector("#relanceSector")?.value || "";
  tourPlan.mode = "proposed";
  tourPlan.openKey = "";
  setActiveTab("tour");
  openTourPlanTab(sector);
});

function openDirectionClient(codeOrName) {
  const key = normalize(codeOrName || "");
  const client = allClients.find((item) => normalize(item.code || "") === key)
    || allClients.find((item) => normalize(item.name || "") === key);
  if (!client) return;
  setActiveTab("client360");
  selectClient360(client);
}

function renderAdminDirection() {
  if (!document.querySelector("#directionReviveBody")) return;
  if (currentUser?.role !== "admin") return;
  if (!adminPurchaseLoaded && !adminDirectionPurchaseLoadTriggered) {
    // Ne tenter le chargement du comparatif achat (pour la marge) qu'une
    // seule fois par session : si l'appel échoue, adminPurchaseLoaded reste
    // false pour toujours, et rappeler renderAdminDirection() dans le .then
    // sans ce garde-fou provoquait une boucle infinie de rechargement.
    adminDirectionPurchaseLoadTriggered = true;
    loadPurchaseComparatif().then(() => renderAdminDirection());
  }
  const overview = buildDirectionOverview();
  renderDirectionKpiRow(overview);
  renderDirectionDailyActions(overview);
  const clientsByGapDesc = [...overview.clientList].sort((a, b) => b.gapCa - a.gapCa);
  const clientsByGapAsc = [...overview.clientList].sort((a, b) => a.gapCa - b.gapCa);
  renderDirectionMoversTable(directionClientsUpBody, clientsByGapDesc.filter((c) => c.gapCa > 0).slice(0, 8), "clientName", "clientName", "clientCode");
  renderDirectionMoversTable(directionClientsDownBody, clientsByGapAsc.filter((c) => c.gapCa < 0).slice(0, 8), "clientName", "clientName", "clientCode");
  const familiesByGapDesc = [...overview.familyList].sort((a, b) => b.gapCa - a.gapCa);
  const familiesByGapAsc = [...overview.familyList].sort((a, b) => a.gapCa - b.gapCa);
  renderDirectionMoversTable(directionFamiliesUpBody, familiesByGapDesc.filter((f) => f.gapCa > 0).slice(0, 8), "family", "family");
  renderDirectionMoversTable(directionFamiliesDownBody, familiesByGapAsc.filter((f) => f.gapCa < 0).slice(0, 8), "family", "family");
}

function getSelectedStatsClientFull() {
  if (!selectedStatsClient) return null;
  const code = normalize(selectedStatsClient.code || "");
  const name = normalize(selectedStatsClient.name || "");
  const scope = currentUser?.role === "admin" ? allClients : visibleClients;
  return scope.find((client) =>
    (code && normalize(client.code || "") === code) ||
    (name && normalize(client.name || "") === name)
  ) || selectedStatsClient;
}

function getStatsRowsForSelectedClient() {
  if (!selectedStatsClient) return [];
  return getStatsRowsForClients([selectedStatsClient]);
}

function percentDelta(current, previous) {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (!prev && cur) return 100;
  if (!prev) return 0;
  return Math.round(((cur - prev) / prev) * 100);
}

function formatPercentDelta(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}%`;
  return `${number}%`;
}

function summarizeClientStatsReport(rows, fullSummary) {
  // `rows` ne contient que le top articles par client renvoyé par le
  // backend (limite historique, cf. getCommercialStatsRows). Sommer ces
  // lignes sous-estime le CA reel des clients ayant plus de references que
  // ce plafond. Quand le "summary" complet (non plafonne) du client est
  // disponible, on l'utilise pour les totaux affiches en tete de rapport ;
  // les listes detaillees (top articles, progressions/baisses, familles)
  // restent calculees a partir de "rows" (c'est deja le rôle du top N).
  const rowsTotalCa = rows.reduce((sum, row) => sum + (Number(row.ca2026) || 0), 0);
  const rowsTotalPreviousCa = rows.reduce((sum, row) => sum + (Number(row.ca2025) || 0), 0);
  const rowsTotalQty = rows.reduce((sum, row) => sum + (Number(row.quantity2026) || 0), 0);
  const rowsTotalPreviousQty = rows.reduce((sum, row) => sum + (Number(row.quantity2025) || 0), 0);
  const rowsActiveRefs = rows.filter((row) => Number(row.quantity2026) > 0 || Number(row.ca2026) > 0).length;
  const hasFullSummary = Boolean(fullSummary);
  const totalCa = hasFullSummary ? (Number(fullSummary.ca2026) || 0) : rowsTotalCa;
  const totalPreviousCa = hasFullSummary ? (Number(fullSummary.ca2025) || 0) : rowsTotalPreviousCa;
  const totalQty = hasFullSummary ? (Number(fullSummary.quantity2026) || 0) : rowsTotalQty;
  const totalPreviousQty = hasFullSummary ? (Number(fullSummary.quantity2025) || 0) : rowsTotalPreviousQty;
  const activeRefs = hasFullSummary ? (Number(fullSummary.articleCount) || rowsActiveRefs) : rowsActiveRefs;
  const previousRefs = rows.filter((row) => Number(row.quantity2025) > 0 || Number(row.ca2025) > 0).length;
  const newRefs = rows.filter((row) => (Number(row.quantity2026) > 0 || Number(row.ca2026) > 0) && !(Number(row.quantity2025) > 0 || Number(row.ca2025) > 0));
  const lostRefs = rows.filter((row) => !(Number(row.quantity2026) > 0 || Number(row.ca2026) > 0) && (Number(row.quantity2025) > 0 || Number(row.ca2025) > 0));
  const topCurrent = [...rows].sort((a, b) => b.ca2026 - a.ca2026).slice(0, 10);
  const topPrevious = [...rows].sort((a, b) => b.ca2025 - a.ca2025).slice(0, 10);
  const progress = [...rows].filter((row) => row.gapCa > 0 || row.gapQuantity > 0).sort((a, b) => (b.gapCa - a.gapCa) || (b.gapQuantity - a.gapQuantity)).slice(0, 8);
  const declines = [...rows].filter((row) => row.gapCa < 0 || row.gapQuantity < 0).sort((a, b) => (a.gapCa - b.gapCa) || (a.gapQuantity - b.gapQuantity)).slice(0, 8);
  const familyMap = new Map();
  rows.forEach((row) => {
    const family = row.family || "Famille non renseignée";
    const item = familyMap.get(family) || { family, ca2026: 0, ca2025: 0, gapCa: 0, quantity2026: 0, quantity2025: 0 };
    item.ca2026 += Number(row.ca2026) || 0;
    item.ca2025 += Number(row.ca2025) || 0;
    item.gapCa += Number(row.gapCa) || 0;
    item.quantity2026 += Number(row.quantity2026) || 0;
    item.quantity2025 += Number(row.quantity2025) || 0;
    familyMap.set(family, item);
  });
  const families = [...familyMap.values()].sort((a, b) => Math.abs(b.gapCa) - Math.abs(a.gapCa)).slice(0, 6);
  const bestFamily = families.filter((item) => item.gapCa > 0).sort((a, b) => b.gapCa - a.gapCa)[0] || null;
  const weakFamily = families.filter((item) => item.gapCa < 0).sort((a, b) => a.gapCa - b.gapCa)[0] || null;
  const gapCaTotal = totalCa - totalPreviousCa;
  const points = [];
  if (gapCaTotal >= 0) {
    points.push({ tone: "up", text: `Chiffre d'affaires en progression de ${formatPercentDelta(percentDelta(totalCa, totalPreviousCa))} sur la période (${formatWholeCurrencyDelta(gapCaTotal)})` + (topCurrent[0] ? `, porté notamment par ${topCurrent[0].articleName}.` : ".") });
  } else {
    points.push({ tone: "down", text: `Chiffre d'affaires en retrait de ${formatPercentDelta(percentDelta(totalCa, totalPreviousCa)).replace("+", "")} sur la période (${formatWholeCurrencyDelta(gapCaTotal)}).` });
  }
  if (progress[0]) points.push({ tone: "up", text: `${progress[0].articleName} est la référence en plus forte progression : ${formatWholeCurrencyDelta(progress[0].gapCa)} (${formatNumberDelta(progress[0].gapQuantity)} unités).` });
  if (newRefs.length) points.push({ tone: "up", text: `${newRefs.length} nouvelle(s) référence(s) commandée(s) cette année, signe d'un élargissement de la gamme utilisée.` });
  if (declines[0]) points.push({ tone: "down", text: `${declines[0].articleName} concentre la plus forte baisse : ${formatWholeCurrencyDelta(declines[0].gapCa)} (${formatNumberDelta(declines[0].gapQuantity)} unités).` });
  if (lostRefs.length) points.push({ tone: "down", text: `${lostRefs.length} référence(s) commandée(s) l'an dernier n'apparaissent plus cette année.` });
  if (bestFamily) points.push({ tone: "up", text: `La famille "${bestFamily.family}" est le principal moteur de croissance (${formatWholeCurrencyDelta(bestFamily.gapCa)}).` });
  else if (weakFamily) points.push({ tone: "down", text: `Famille en retrait : ${weakFamily.family} (${formatWholeCurrencyDelta(weakFamily.gapCa)}).` });
  return { totalCa, totalPreviousCa, totalQty, totalPreviousQty, activeRefs, previousRefs, newRefs, lostRefs, topCurrent, topPrevious, progress, declines, families, points: points.slice(0, 6) };
}

function shortPdfText(value, max = 64) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

function createClientStatsReportPdf(client, rows) {
  const fullSummary = client ? getClientArticleStats360(client)?.summary : null;
  const summary = summarizeClientStatsReport(rows, fullSummary);
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 26;
  const NAVY = "#1B3A5C";
  const NAVY_DARK = "#14304D";
  const BLUE_LIGHT = "#4F8FC4";
  const GREEN = "#1E9E5A";
  const GREEN_BG = "#E5F5EC";
  const RED = "#D0453B";
  const RED_BG = "#FBEBEA";
  const CARD_BG = "#EEF1F5";
  const ROW_ALT = "#F3F5F8";
  const GRAY_TXT = "#5A6472";
  const GRAY = "#8A93A0";
  const WHITE = "#FFFFFF";
  const BAND_H = 74;
  const pages = [];
  let commands = "";
  let color = "#000000";

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    return [0, 2, 4].map((index) => parseInt(clean.slice(index, index + 2), 16) / 255);
  }

  function setColor(hex) {
    color = hex;
    const [r, g, b] = hexToRgb(hex);
    commands += `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG\n`;
  }

  function fillRect(x, yTop, w, h, fill = CARD_BG) {
    const previous = color;
    setColor(fill);
    commands += `${Number(x).toFixed(2)} ${(pageHeight - yTop - h).toFixed(2)} ${Number(w).toFixed(2)} ${Number(h).toFixed(2)} re f\n`;
    setColor(previous);
  }

  function strokeRect(x, yTop, w, h, stroke = "#D7DEE8") {
    const previous = color;
    setColor(stroke);
    commands += `${Number(x).toFixed(2)} ${(pageHeight - yTop - h).toFixed(2)} ${Number(w).toFixed(2)} ${Number(h).toFixed(2)} re S\n`;
    setColor(previous);
  }

  function strokeLine(x1, y1Top, x2, y2Top, stroke = "#D7DEE8", width = 0.8) {
    const previous = color;
    setColor(stroke);
    commands += `${Number(width).toFixed(2)} w ${Number(x1).toFixed(2)} ${(pageHeight - y1Top).toFixed(2)} m ${Number(x2).toFixed(2)} ${(pageHeight - y2Top).toFixed(2)} l S 1 w\n`;
    setColor(previous);
  }

  function pathFill(points, fillColor) {
    setColor(fillColor);
    let cmd = `${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)} m `;
    for (let i = 1; i < points.length; i++) cmd += `${points[i][0].toFixed(2)} ${points[i][1].toFixed(2)} l `;
    cmd += "f\n";
    commands += cmd;
  }
  function ringSlicePoints(cx, cy, rOuter, rInner, a0, a1, steps) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push([cx + rOuter * Math.cos(a), cy + rOuter * Math.sin(a)]);
    }
    for (let i = steps; i >= 0; i--) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push([cx + rInner * Math.cos(a), cy + rInner * Math.sin(a)]);
    }
    return pts;
  }
  function drawDonut(cxTop, cyTop, rOuter, rInner, frac, tone) {
    const cx = cxTop;
    const cy = pageHeight - cyTop;
    const start = -Math.PI / 2;
    const sweep = 2 * Math.PI * Math.max(0, Math.min(1, frac));
    pathFill(ringSlicePoints(cx, cy, rOuter, rInner, start, start + 2 * Math.PI, 90), "#E7EAEF");
    if (sweep > 0.001) {
      pathFill(ringSlicePoints(cx, cy, rOuter, rInner, start, start + sweep, Math.max(2, Math.round(90 * (sweep / (2 * Math.PI))))), tone);
    }
  }
  function drawWaterfall(x, yTop, w, h, steps) {
    const maxVal = Math.max(...steps.map((s) => s.base + Math.abs(s.val)), 1);
    const scale = h / (maxVal * 1.18);
    const barW = Math.min(58, (w - 3 * 18) / 4);
    const gap = (w - 4 * barW) / 3;
    steps.forEach((s, i) => {
      const bx = x + i * (barW + gap);
      const barH = Math.max(Math.abs(s.val) * scale, 2);
      const barTopY = yTop + h - (s.base * scale + barH);
      fillRect(bx, barTopY, barW, barH, s.color);
      setColor(NAVY_DARK);
      textAt(bx + barW / 2, barTopY - 6, 9, s.isTotal ? formatWholeCurrency(s.val) : formatWholeCurrencyDelta(s.val), { bold: true, align: "center", max: 20 });
      setColor(GRAY_TXT);
      textAt(bx + barW / 2, yTop + h + 13, 7.6, s.label, { align: "center", max: 20 });
    });
  }

  function circle(cx, yTop, radius, fill = RED) {
    const previous = color;
    const cy = pageHeight - yTop;
    const k = radius * 0.5522847498;
    setColor(fill);
    commands += `${(cx + radius).toFixed(2)} ${cy.toFixed(2)} m ${(cx + radius).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + radius).toFixed(2)} ${cx.toFixed(2)} ${(cy + radius).toFixed(2)} c ${(cx - k).toFixed(2)} ${(cy + radius).toFixed(2)} ${(cx - radius).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - radius).toFixed(2)} ${cy.toFixed(2)} c ${(cx - radius).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - radius).toFixed(2)} ${cx.toFixed(2)} ${(cy - radius).toFixed(2)} c ${(cx + k).toFixed(2)} ${(cy - radius).toFixed(2)} ${(cx + radius).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + radius).toFixed(2)} ${cy.toFixed(2)} c f\n`;
    setColor(previous);
  }

  function approximateTextWidth(text, size) {
    return String(text || "").length * size * 0.48;
  }

  function pdfLiteralString(value) {
    // WinAnsiEncoding (cp1252) partage les memes codes que Unicode pour les
    // lettres accentuees latines (0xA0-0xFF) : on les preserve donc au lieu
    // de les degrader en ASCII, pour un rendu propre et lisible.
    const text = String(value || "")
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, "-")
      .replace(/\s+/g, " ")
      .trim();
    let escaped = "";
    for (const char of text) {
      const code = char.codePointAt(0);
      if (char === "\\") { escaped += "\\\\"; continue; }
      if (char === "(") { escaped += "\\("; continue; }
      if (char === ")") { escaped += "\\)"; continue; }
      if (code === 0x20ac) { escaped += "\\200"; continue; }
      if (code >= 0x20 && code <= 0x7e) { escaped += char; continue; }
      if (code >= 0xa0 && code <= 0xff) { escaped += "\\" + code.toString(8).padStart(3, "0"); continue; }
      escaped += " ";
    }
    return `(${escaped})`;
  }

  function textAt(x, yTop, size, text, options = {}) {
    const font = options.bold ? "F2" : "F1";
    const value = shortPdfText(text, options.max || 130);
    const safe = pdfLiteralString(value);
    const drawX = options.align === "right"
      ? x - approximateTextWidth(value, size)
      : options.align === "center"
        ? x - approximateTextWidth(value, size) / 2
        : x;
    commands += `BT /${font} ${size} Tf ${drawX.toFixed(2)} ${(pageHeight - yTop).toFixed(2)} Td ${safe} Tj ET\n`;
  }

  function pageHeader(title, subtitle, pageNum, pageTotal) {
    fillRect(0, 0, pageWidth, pageHeight, "#FFFFFF");
    fillRect(0, 0, pageWidth, BAND_H, NAVY);
    fillRect(0, BAND_H, pageWidth, 2.4, BLUE_LIGHT);
    setColor(WHITE);
    textAt(margin, 34, 16, title, { bold: true, max: 76 });
    setColor("#C7D2E0");
    textAt(margin, 50, 9.2, subtitle, { max: 120 });
    circle(pageWidth - margin - 42, 26, 5, RED);
    circle(pageWidth - margin - 26, 38, 7, RED);
    circle(pageWidth - margin - 48, 46, 4.5, RED);
    setColor(GRAY);
    textAt(pageWidth - margin, pageHeight - 16, 7.3, `Page ${pageNum}/${pageTotal} — Schuller Eh'Klar`, { align: "right" });
  }

  function addPage(title, subtitle, pageNum, pageTotal) {
    if (commands) pages.push(commands);
    commands = "";
    setColor("#000000");
    pageHeader(title, subtitle, pageNum, pageTotal);
  }

  function card(x, y, w, h, label, value, detail) {
    fillRect(x, y, w, h, CARD_BG);
    fillRect(x, y, 4, h, NAVY);
    setColor(GRAY_TXT);
    textAt(x + 16, y + 18, 8.6, label.toUpperCase(), { bold: true, max: 34 });
    setColor(NAVY_DARK);
    textAt(x + 16, y + 40, 17, value, { bold: true, max: 22 });
    setColor(GRAY_TXT);
    textAt(x + 16, y + 54, 8.4, detail, { max: 42 });
  }

  function pill(x, y, text, toneColor) {
    const fg = toneColor || NAVY_DARK;
    const bg = fg === GREEN ? GREEN_BG : fg === RED ? RED_BG : "#E3E8EE";
    const w = approximateTextWidth(text, 8.6) + 16;
    fillRect(x, y - 11, w, 15, bg);
    setColor(fg);
    textAt(x + 8, y, 8.6, text, { bold: true, max: 40 });
  }

  function sectionTitle(title, x, y) {
    setColor(NAVY_DARK);
    textAt(x, y, 11, title, { bold: true, max: 90 });
  }

  function dashSectionTitle(title, x, y, dashColor) {
    fillRect(x, y - 10, 4, 13, dashColor);
    setColor(NAVY_DARK);
    textAt(x + 11, y + 1, 11, title, { bold: true, max: 80 });
  }

  function table(title, tableRows, yStart, columns, options = {}) {
    let y = yStart;
    if (options.dashColor) dashSectionTitle(title, margin, y, options.dashColor);
    else sectionTitle(title, margin, y);
    y += 15;
    fillRect(margin, y, pageWidth - margin * 2, 20, NAVY);
    setColor(WHITE);
    columns.forEach((col) => textAt(col.x, y + 13, 6.9, col.title, { bold: true, max: col.max || 18, align: col.align }));
    y += 20;
    const visibleRows = tableRows.slice(0, options.limit || 9);
    if (!visibleRows.length) {
      fillRect(margin, y, pageWidth - margin * 2, 26, ROW_ALT);
      setColor(GRAY_TXT);
      textAt(margin + 12, y + 17, 8, options.empty || "Aucune donnée sur cette sélection.");
      return y + 36;
    }
    const rowH = options.rowH || 22;
    visibleRows.forEach((row, index) => {
      if (index % 2 === 0) fillRect(margin, y - 1, pageWidth - margin * 2, rowH + 1, ROW_ALT);
      strokeLine(margin, y + rowH, pageWidth - margin, y + rowH, "#E8EDF3", 0.4);
      columns.forEach((col) => {
        const value = typeof col.value === "function" ? col.value(row) : row[col.value];
        if (col.color) setColor(col.color(row));
        else setColor(col.muted ? GRAY_TXT : "#232A33");
        textAt(col.x, y + rowH - 7, col.size || 6.9, value, { bold: col.bold, max: col.max || 24, align: col.align });
        setColor("#000000");
      });
      y += rowH;
    });
    return y + 8;
  }

  const clientName = client?.name || selectedStatsClient?.name || rows[0]?.clientName || "Client";
  const clientCode = client?.code || selectedStatsClient?.code || rows[0]?.clientCode || "";
  const city = [client?.billingZip || client?.deliveryZip || "", client?.billingCity || client?.deliveryCity || ""].filter(Boolean).join(" ");
  const period = new Date().toLocaleDateString("fr-FR");
  const totalGapCa = summary.totalCa - summary.totalPreviousCa;
  const totalGapQty = summary.totalQty - summary.totalPreviousQty;
  const evolPct = percentDelta(summary.totalCa, summary.totalPreviousCa);
  const PAGE_TOTAL = 2;

  addPage(`Analyse client — ${clientName}`, `Vue d'ensemble & top articles  ·  Généré le ${period}`, 1, PAGE_TOTAL);
  setColor(GRAY_TXT);
  textAt(margin, BAND_H + 18, 8.4, [clientCode, rows[0]?.sector || client?.sector || "", city].filter(Boolean).join("  ·  "), { max: 120 });

  let y = BAND_H + 34;
  const cardW = (pageWidth - margin * 2 - 2 * 10) / 3;
  const cardH = 78;
  card(margin, y, cardW, cardH, "Chiffre d'affaires", formatWholeCurrency(summary.totalCa), `Année précédente : ${formatWholeCurrency(summary.totalPreviousCa)}`);
  pill(margin + 16, y + cardH - 12, `${formatPercentDelta(evolPct)}  (${formatWholeCurrencyDelta(totalGapCa)})`, totalGapCa >= 0 ? GREEN : RED);
  card(margin + cardW + 10, y, cardW, cardH, "Quantités vendues", `${formatNumber(summary.totalQty)} unités`, `Année précédente : ${formatNumber(summary.totalPreviousQty)} unités`);
  pill(margin + cardW + 10 + 16, y + cardH - 12, formatPercentDelta(percentDelta(summary.totalQty, summary.totalPreviousQty)), totalGapQty >= 0 ? GREEN : RED);
  card(margin + 2 * (cardW + 10), y, cardW, cardH, "Références actives", `${summary.activeRefs} références`, `${summary.newRefs.length} nouvelle(s) / ${summary.lostRefs.length} perdue(s)`);
  pill(margin + 2 * (cardW + 10) + 16, y + cardH - 12, `${summary.progress.length} en hausse / ${summary.declines.length} en baisse`, null);

  y += cardH + 24;
  sectionTitle("Comment le chiffre d'affaires a évolué", margin, y);
  y += 14;
  const totalGains = summary.progress.reduce((s, m) => s + m.gapCa, 0);
  const totalPertes = summary.declines.reduce((s, m) => s + m.gapCa, 0);
  const wfH = 108;
  const wfW = pageWidth - margin * 2 - 130;
  drawWaterfall(margin, y, wfW, wfH, [
    { label: "Année précédente", base: 0, val: summary.totalPreviousCa, color: NAVY, isTotal: true },
    { label: "Progressions", base: summary.totalPreviousCa, val: totalGains, color: GREEN, isTotal: false },
    { label: "Baisses", base: summary.totalPreviousCa + totalGains, val: totalPertes, color: RED, isTotal: false },
    { label: "Cette année", base: 0, val: summary.totalCa, color: BLUE_LIGHT, isTotal: true },
  ]);
  const donutCx = pageWidth - margin - 46;
  const donutCyTop = y + wfH / 2 - 4;
  drawDonut(donutCx, donutCyTop, 44, 31, Math.min(Math.abs(evolPct) / 100, 1), totalGapCa >= 0 ? GREEN : RED);
  setColor(totalGapCa >= 0 ? GREEN : RED);
  textAt(donutCx, donutCyTop + 3, 14, formatPercentDelta(evolPct), { bold: true, align: "center", max: 12 });
  setColor(GRAY_TXT);
  textAt(donutCx, donutCyTop + 13, 6.6, "vs année précédente", { align: "center", max: 24 });
  y += wfH + 26;

  sectionTitle("Analyse par famille", margin, y);
  y += 20;
  const maxFamilyGap = Math.max(...summary.families.map((item) => Math.abs(item.gapCa)), 1);
  summary.families.slice(0, 6).forEach((item) => {
    const gapColor = item.gapCa >= 0 ? GREEN : RED;
    setColor("#232A33");
    textAt(margin, y, 7.6, item.family, { bold: true, max: 30 });
    fillRect(margin + 140, y - 9, 170, 8, "#E8EDF3");
    fillRect(margin + 140, y - 9, Math.max(3, 170 * (Math.abs(item.gapCa) / maxFamilyGap)), 8, gapColor);
    setColor(gapColor);
    textAt(margin + 322, y, 7.4, formatWholeCurrencyDelta(item.gapCa), { bold: true, max: 18 });
    setColor(GRAY_TXT);
    textAt(margin + 408, y, 7.4, `${formatNumberDelta(item.quantity2026 - item.quantity2025)} u.`, { max: 16 });
    y += 22;
  });
  y += 6;

  const fullColumns = [
    { title: "Réf.", x: margin + 14, value: "articleCode", bold: true, max: 11 },
    { title: "Désignation", x: margin + 62, value: (row) => row.articleName, max: 32 },
    { title: "Qté N", x: 300, value: (row) => formatNumber(row.quantity2026), align: "right", bold: true, max: 9 },
    { title: "Qté N-1", x: 348, value: (row) => formatNumber(row.quantity2025), align: "right", muted: true, max: 9 },
    { title: "Écart qté", x: 400, value: (row) => formatNumberDelta(row.gapQuantity), align: "right", color: (row) => (row.gapQuantity >= 0 ? GREEN : RED), max: 10 },
    { title: "CA N", x: 462, value: (row) => formatWholeCurrency(row.ca2026), align: "right", bold: true, max: 12 },
    { title: "Écart CA", x: pageWidth - margin - 6, value: (row) => formatWholeCurrencyDelta(row.gapCa), align: "right", color: (row) => (row.gapCa >= 0 ? GREEN : RED), bold: true, max: 13 },
  ];
  y = table(`Top ${Math.min(rows.length, 10)} articles — cette année vs année précédente`, summary.topCurrent, y, fullColumns, { limit: 10, rowH: 20 });

  addPage(`Analyse client — ${clientName}`, "Articles en baisse / en progression & points clés", 2, PAGE_TOTAL);
  y = BAND_H + 30;
  const yAfterDeclines = table("Articles en plus forte baisse", summary.declines, y, fullColumns, { limit: 8, rowH: 19, empty: "Aucun recul détecté.", dashColor: RED });
  y = table("Articles en plus forte progression", summary.progress, yAfterDeclines + 22, fullColumns, { limit: 8, rowH: 19, empty: "Aucune progression détectée.", dashColor: GREEN });

  const boxTop = y + 14;
  const boxH = Math.max(pageHeight - 40 - boxTop, 90);
  const headerH = 26;
  fillRect(margin, boxTop, pageWidth - margin * 2, boxH, CARD_BG);
  fillRect(margin, boxTop, pageWidth - margin * 2, headerH, NAVY);
  setColor(WHITE);
  textAt(margin + 16, boxTop + 18, 12.5, "Points clés", { bold: true });
  const points = summary.points;
  const nPoints = Math.max(points.length, 1);
  const contentTop = boxTop + headerH + 16;
  const contentH = boxH - headerH - 24;
  const slotH = Math.min(contentH / nPoints, 44);
  points.forEach((point, i) => {
    const slotTop = contentTop + i * slotH;
    const dotColor = point.tone === "up" ? GREEN : RED;
    fillRect(margin + 16, slotTop - 8, 8, 8, dotColor);
    setColor("#232A33");
    const wrapWidth = pageWidth - margin * 2 - 50;
    const approxCharsPerLine = Math.floor(wrapWidth / (8.6 * 0.48));
    const words = point.text.split(" ");
    let line1 = "";
    let line2 = "";
    words.forEach((word) => {
      if ((line1 + " " + word).trim().length <= approxCharsPerLine && !line2) line1 = (line1 + " " + word).trim();
      else line2 = (line2 + " " + word).trim();
    });
    textAt(margin + 34, slotTop, 9, line1);
    if (line2) textAt(margin + 34, slotTop + 12, 9, line2);
    if (i < nPoints - 1) strokeLine(margin + 16, slotTop + slotH - 10, pageWidth - margin - 16, slotTop + slotH - 10, "#DEE3E9", 0.6);
  });

  setColor(GRAY_TXT);
  textAt(margin, pageHeight - 30, 7, "Document client : chiffres HT et quantités uniquement. Les marges ne sont jamais affichées.");

  if (commands) pages.push(commands);
  const objects = [];
  const addObject = (content) => {
    objects.push(content);
    return objects.length;
  };
  const fontRegular = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBold = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageRefs = [];
  pages.forEach((pageCommands) => {
    const contentRef = addObject(`<< /Length ${pageCommands.length} >>\nstream\n${pageCommands}\nendstream`);
    const pageRef = addObject(
      `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentRef} 0 R >>`
    );
    pageRefs.push(pageRef);
  });
  const pagesRef = addObject(`<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(" ")}] /Count ${pageRefs.length} >>`);
  pageRefs.forEach((pageRef) => {
    objects[pageRef - 1] = objects[pageRef - 1].replace("/Parent 0 0 R", `/Parent ${pagesRef} 0 R`);
  });
  const catalogRef = addObject(`<< /Type /Catalog /Pages ${pagesRef} 0 R >>`);
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogRef} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

function previewClientStatsReport() {
  if (!selectedStatsClient) {
    if (statsReportStatus) {
      statsReportStatus.className = "tarif-send-status is-error";
      statsReportStatus.textContent = "Sélectionnez d'abord un client dans la recherche.";
    }
    statsClientFilter?.focus();
    return;
  }
  const rows = getStatsRowsForSelectedClient();
  if (!rows.length) {
    if (statsReportStatus) {
      statsReportStatus.className = "tarif-send-status is-error";
      statsReportStatus.textContent = "Aucune statistique disponible pour ce client.";
    }
    return;
  }
  const client = getSelectedStatsClientFull();
  const pdfBlob = createClientStatsReportPdf(client, rows);
  const blobUrl = URL.createObjectURL(pdfBlob);
  const opened = window.open(blobUrl, "_blank");
  if (!opened) {
    const filename = `Analyse_${sanitizeDownloadName(client?.name || selectedStatsClient.name || "client")}_${new Date().toISOString().slice(0, 10)}.pdf`;
    downloadBlob(filename, pdfBlob);
  }
  recordActivity("Analyse client - aperçu", `${client?.name || selectedStatsClient.name}`);
}

async function sendClientStatsReport() {
  if (!statsReportStatus || !statsReportRecipient || !sendStatsReport) return;
  statsReportStatus.className = "tarif-send-status";
  const recipient = statsReportRecipient.value.trim();
  if (!selectedStatsClient) {
    statsReportStatus.textContent = "Sélectionnez d'abord un client dans la recherche.";
    statsReportStatus.classList.add("is-error");
    statsClientFilter?.focus();
    return;
  }
  if (!statsReportRecipient.checkValidity() || !recipient) {
    statsReportStatus.textContent = "Saisissez une adresse e-mail valide.";
    statsReportStatus.classList.add("is-error");
    statsReportRecipient.focus();
    return;
  }
  const rows = getStatsRowsForSelectedClient();
  if (!rows.length) {
    statsReportStatus.textContent = "Aucune statistique disponible pour ce client.";
    statsReportStatus.classList.add("is-error");
    return;
  }
  const client = getSelectedStatsClientFull();
  const filename = `Analyse_${sanitizeDownloadName(client?.name || selectedStatsClient.name || "client")}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const pdfBlob = createClientStatsReportPdf(client, rows);
  if (isTrainingAccount()) {
    showTrainingStatus(statsReportStatus, "Mode formation : analyse PDF validée, aucun e-mail réel envoyé.");
    return;
  }
  sendStatsReport.disabled = true;
  sendStatsReport.textContent = "Envoi en cours…";
  statsReportStatus.textContent = "Préparation de l'analyse PDF…";
  try {
    await postService({
      action: "sendClientStatsReport",
      recipient,
      destinationEmail: recipient,
      client: JSON.stringify({
        code: client?.code || selectedStatsClient.code || "",
        name: client?.name || selectedStatsClient.name || "",
        sector: client?.sector || selectedStatsClient.sector || "",
      }),
      pdfName: filename,
      pdfBase64: await blobToBase64(pdfBlob),
    });
    statsReportStatus.textContent = `Analyse envoyée à ${recipient}.`;
    statsReportStatus.classList.add("is-success");
    recordActivity("Analyse client envoyée", `${client?.name || selectedStatsClient.name} - ${recipient}`);
  } catch (error) {
    downloadBlob(filename, pdfBlob);
    statsReportStatus.textContent = "Envoi automatique indisponible : le PDF a été téléchargé.";
    statsReportStatus.classList.add("is-warning");
  } finally {
    sendStatsReport.disabled = false;
    sendStatsReport.textContent = "Envoyer l'analyse PDF";
  }
}

function resetCommercialStatsFilters() {
  selectedStatsClient = null;
  selectedStatsClients = [];
  renderStatsClientChips();
  statsClientSuggestions?.classList.remove("is-open");
  [statsClientFilter, statsReferenceFilter, statsArticleFilter].forEach((input) => {
    if (input) input.value = "";
  });
  if (statsSortSelect) statsSortSelect.value = "caDesc";
  renderCommercialStats();
}

// Historique des bons de livraison du client (meme source que l'onglet
// "Historique commandes"), directement dans la fiche client.
function deliveryClientKey(value) {
  return normalize(value || "").replace(/\s+/g, "").replace(/^fr/, "");
}

function getClientDeliveryOrders(client) {
  const code = deliveryClientKey(client?.code);
  const name = normalize(client?.name || "");
  return deliveryOrderHistory
    .filter((order) => (code && deliveryClientKey(order.clientCode) === code) || (!code && name && normalize(order.clientName || "") === name))
    .sort((a, b) => deliveryHistoryDateValue(b.date) - deliveryHistoryDateValue(a.date));
}

function renderClient360Deliveries(client) {
  const container = document.querySelector("#client360Deliveries");
  const badge = document.querySelector("#client360DeliveriesCount");
  if (!container || !client) return;
  if (!deliveryOrderHistoryLoaded) {
    container.innerHTML = '<div class="dashboard-empty">Chargement de l’historique des livraisons…</div>';
    if (badge) badge.textContent = "…";
    loadDeliveryOrderHistory().then(() => {
      if (selectedClient360 === client && deliveryOrderHistoryLoaded) renderClient360Deliveries(client);
      else if (selectedClient360 === client) container.innerHTML = '<div class="dashboard-empty">Historique des livraisons indisponible pour le moment.</div>';
    });
    return;
  }
  const orders = getClientDeliveryOrders(client);
  if (badge) badge.textContent = String(orders.length);
  if (!orders.length) {
    container.innerHTML = '<div class="dashboard-empty">Aucune commande livrée trouvée pour ce client dans les bons de livraison reçus.</div>';
    return;
  }
  const total = orders.reduce((sum, order) => sum + (Number(order.totalHt) || 0), 0);
  container.innerHTML = `
    <p class="client360-deliveries-summary">${orders.length} livraison${orders.length > 1 ? "s" : ""} · ${escapeHtml(formatter.format(total))} HT · dernière le ${escapeHtml(orders[0].date || "-")}</p>
    ${orders.slice(0, 10).map((order) => {
      const lines = Array.isArray(order.lines) ? order.lines : [];
      return `
      <details class="client360-delivery">
        <summary>
          <strong>${escapeHtml(order.date || "-")}</strong>
          <span>BL ${escapeHtml(order.number || "-")} · ${lines.length} produit${lines.length > 1 ? "s" : ""}</span>
          <em>${escapeHtml(formatter.format(Number(order.totalHt) || 0))}</em>
        </summary>
        <ul>${lines.map((line) => `<li><b>${escapeHtml(line.reference || "-")}</b> ${escapeHtml(line.designation || "")} <span>× ${escapeHtml(String(line.quantity ?? "-"))}</span></li>`).join("") || "<li>Aucune ligne disponible.</li>"}</ul>
      </details>`;
    }).join("")}
    <button class="ghost-button compact" type="button" data-client360-open-history>Voir tout dans Historique commandes</button>`;
}

function selectClient360(client) {
  selectedClient360 = client;
  markTutorialTabDone("client360");
  if (client360Search) client360Search.value = client.name;
  client360Suggestions?.classList.remove("is-open");
  document.querySelector("#client360Grid")?.classList.remove("is-empty");
  if (client360Status) client360Status.textContent = "Client selectionne";
  const data = getClient360Data(client);
  const articleSummary = data.articleStats?.summary || buildClientArticleFallbackSummary(data.articleStats) || null;
  const caLabel = articleSummary ? formatWholeCurrency(articleSummary.ca2026) : data.stats ? formatWholeCurrency(data.stats.revenue) : "--";
  const caPreviousLabel = articleSummary ? formatWholeCurrency(articleSummary.ca2025) : "--";
  const gapCa = articleSummary ? Number(articleSummary.gapCa || ((Number(articleSummary.ca2026) || 0) - (Number(articleSummary.ca2025) || 0))) : null;
  const evolutionLabel = articleSummary ? formatWholeCurrencyDelta(gapCa) : "--";
  const topArticles = Array.isArray(data.articleStats?.topArticles) ? data.articleStats.topArticles : [];
  const client360WazeAddress = getClientRouteAddress(client);
  client360Summary.innerHTML = `
    <article class="selected-client client360-identity">
      <div>
        <strong>${escapeHtml(client.name)}</strong>
        <span>${escapeHtml(client.code)} - ${escapeHtml(client.sector || "")}</span>
        <span>${escapeHtml(client.deliveryAddress || client.billingAddress || "")}</span>
        <span>${escapeHtml(client.deliveryZip || client.billingZip || "")} ${escapeHtml(client.deliveryCity || client.billingCity || "")}</span>
        ${client360WazeAddress ? `<button class="ghost-button compact client360-waze-button" type="button" data-client360-waze="${escapeHtml(client.code)}">Itinéraire Waze</button>` : ""}
      </div>
      <div class="client360-kpis">
        <span><small>CA 2026</small><strong>${escapeHtml(caLabel)}</strong></span>
        <span><small>CA N-1</small><strong>${escapeHtml(caPreviousLabel)}</strong></span>
        <span class="${client360StatTrendClass(gapCa)}"><small>Écart CA</small><strong>${escapeHtml(evolutionLabel)}</strong></span>
        <span><small>Prix nets</small><strong>${data.prenetEntries.length}</strong></span>
      </div>
    </article>
  `;
  if (client360PrenetCount) client360PrenetCount.textContent = String(data.prenetEntries.length);
  if (client360OrdersCount) client360OrdersCount.textContent = String(topArticles.length);
  if (client360Prenets) client360Prenets.innerHTML = renderClient360PrenetStats(data.prenetEntries.slice(0, 14));
  if (client360Orders) client360Orders.innerHTML = renderClient360ArticleStats(topArticles);
  renderClient360Deliveries(client);
  recordActivity("Fiche client consultee", `${client.name} (${client.code})`);
}

function openClient360LinkedTab(target, orderId = "") {
  if (!selectedClient360) return;
  if (target === "notes") {
    setActiveTab("notes");
    selectNotesClient(selectedClient360);
    return;
  }
  if (target === "quote") {
    setActiveTab("quote");
    selectQuoteClient(selectedClient360);
    renderQuoteHistory();
    return;
  }
  if (target === "prenet") {
    const prenet = getClientPrenet360(selectedClient360);
    setActiveTab("prenet");
    if (prenet) selectPrenetClient(prenet);
    return;
  }
  if (target === "order") {
    setActiveTab("order");
    if (orderId) activeHistoryOrderId = orderId;
    renderOrderHistory();
    requestAnimationFrame(() => document.querySelector(".order-history-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
}

function buildGlobalSearchResults(query) {
  if (!currentUser) return [];
  const cleanQuery = normalize(query.trim());
  if (cleanQuery.length < 2) return [];
  const results = [];

  // Classement : le client dont le NOM commence par la saisie d'abord, puis un
  // mot du nom, puis le nom qui contient la saisie, puis code / ville / adresse.
  const clientSearchRank = (client) => {
    const name = normalize(client.name || "");
    const code = normalize(client.code || "");
    if (code === cleanQuery || name === cleanQuery) return 0;
    if (name.startsWith(cleanQuery)) return 1;
    if (name.split(/[\s\-'.,/&]+/).some((word) => word.startsWith(cleanQuery))) return 2;
    if (name.includes(cleanQuery)) return 3;
    if (code.includes(cleanQuery)) return 4;
    const other = normalize([client.billingCity, client.billingZip, client.deliveryCity, client.deliveryZip, client.deliveryAddress, client.sector].join(" "));
    return other.includes(cleanQuery) ? 5 : -1;
  };
  visibleClients
    .map((client) => ({ client, rank: clientSearchRank(client) }))
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank || String(a.client.name || "").localeCompare(String(b.client.name || ""), "fr"))
    .slice(0, 8)
    .map((item) => item.client)
    .forEach((client) => {
      results.push({
        type: "client",
        title: client.name,
        meta: `${client.code} - ${client.deliveryZip || client.billingZip || ""} ${client.deliveryCity || client.billingCity || ""}`,
        action: () => {
          setActiveTab("client360");
          selectClient360(client);
        },
      });
    });

  getVisibleStoredOrders()
    .filter((order) => normalize([
      order.orderNumber,
      order.client?.name,
      order.client?.code,
      order.note,
      ...(order.lines || []).flatMap((line) => [line.ref, line.name]),
    ].join(" ")).includes(cleanQuery))
    .slice(0, 5)
    .forEach((order) => {
      results.push({
        type: "commande",
        title: order.orderNumber,
        meta: `${order.client?.name || "Client"} - ${formatStoredDate(order.dayKey || order.orderDate || todayInputDate())}`,
        action: () => {
          setActiveTab("order");
          activeHistoryOrderId = order.id;
          renderOrderHistory();
          requestAnimationFrame(() => document.querySelector(".order-history-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
        },
      });
    });

  getVisibleVisitNotes()
    .filter((note) => normalize([note.clientName, note.clientCode, note.text, note.reminderText].join(" ")).includes(cleanQuery))
    .slice(0, 5)
    .forEach((note) => {
      results.push({
        type: "note",
        title: note.clientName,
        meta: `${formatNoteDate(note.date)} - ${(note.text || "").slice(0, 90)}`,
        action: () => {
          const client = findVisibleClientByCode(note.clientCode);
          setActiveTab("notes");
          if (client) selectNotesClient(client);
        },
      });
    });

  getVisibleProspectionRecords()
    .filter((record) => normalize([record.company, record.city, record.zip, record.phone, record.sector, record.notes, prospectionStatusLabel(record.status)].join(" ")).includes(cleanQuery))
    .slice(0, 6)
    .forEach((record) => {
      results.push({
        type: "prospect",
        title: record.company,
        meta: `${record.zip || ""} ${record.city || ""} - ${prospectionStatusLabel(record.status)}`,
        action: () => {
          setActiveTab("prospection");
          prospectionStatusFilter.value = "all";
          renderProspectionRecords();
          requestAnimationFrame(() => document.querySelector(`[data-prospection-card="${CSS.escape(record.id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
        },
      });
    });

  products
    .filter((product) => normalize([product.ref, product.gencod, product.name].join(" ")).includes(cleanQuery))
    .slice(0, 5)
    .forEach((product) => {
      results.push({
        type: "reference",
        title: product.ref,
        meta: `${product.name || ""}${product.price ? ` - ${formatter.format(product.price)}` : ""}`,
        action: () => {
          setActiveTab("order");
          productRefs.value = product.ref;
          clientSearch.focus();
        },
      });
    });

  getVisiblePrenetClients()
    .filter((client) => normalize([
      client.code,
      client.name,
      ...(client.entries || []).flatMap((entry) => [entry.ref, entry.designation]),
    ].join(" ")).includes(cleanQuery))
    .slice(0, 4)
    .forEach((client) => {
      results.push({
        type: "prix net",
        title: client.name || client.code,
        meta: `${client.code || ""} - ${(client.entries || []).length} reference(s)`,
        action: () => {
          setActiveTab("prenet");
          selectPrenetClient(client);
        },
      });
    });

  getPromotionHistory()
    .filter((item) => normalize([item.clientName, item.recipient, item.city, ...(item.promotions || [])].join(" ")).includes(cleanQuery))
    .slice(0, 4)
    .forEach((item) => {
      results.push({
        type: "promotion",
        title: item.clientName || item.recipient,
        meta: `${new Date(item.date).toLocaleDateString("fr-FR")} - ${(item.promotions || []).join(", ")}`,
        action: () => {
          setActiveTab("promotion");
          if (item.clientCode) {
            const client = visibleClients.find((clientItem) => clientItem.code === item.clientCode);
            if (client) selectPromotionClient(client);
          }
        },
      });
    });

  try {
    const draft = JSON.parse(localStorage.getItem(`${orderDraftStorageKey}:${currentUser.id}`) || "null");
    if (draft && normalize([draft.clientCode, draft.note, ...(draft.lines || []).map((line) => line.ref)].join(" ")).includes(cleanQuery)) {
      results.push({
        type: "brouillon",
        title: "Commande en cours",
        meta: `${draft.clientCode || "Sans client"} - sauvegardée localement`,
        action: () => {
          setActiveTab("order");
          restoreOrderDraft();
        },
      });
    }
  } catch {}

  Object.entries(tariffConfig.documents || {})
    .filter(([, doc]) => normalize([doc.name, doc.id].join(" ")).includes(cleanQuery))
    .slice(0, 4)
    .forEach(([id, doc]) => {
      results.push({
        type: "document",
        title: doc.name,
        meta: "Tarifs & Documents",
        action: () => {
          setActiveTab("tarif");
          openTarifForm(id);
        },
      });
    });

  return results.slice(0, 18);
}

function renderGlobalSearchResults() {
  if (!globalSearchInput || !globalSearchResults) return;
  const results = buildGlobalSearchResults(globalSearchInput.value);
  if (!results.length) {
    globalSearchResults.classList.toggle("is-hidden", globalSearchInput.value.trim().length < 2);
    globalSearchResults.innerHTML = globalSearchInput.value.trim().length >= 2
      ? `<div class="global-search-empty">Aucun resultat trouve.</div>`
      : "";
    return;
  }
  globalSearchResults.innerHTML = results.map((item, index) => `
    <button type="button" data-global-result="${index}">
      <span>${escapeHtml(item.type)}</span>
      <strong>${escapeHtml(item.title || "-")}</strong>
      <small>${escapeHtml(item.meta || "")}</small>
    </button>
  `).join("");
  globalSearchResults._results = results;
  globalSearchResults.classList.remove("is-hidden");
}

function openGlobalSearchResult(index) {
  const item = globalSearchResults?._results?.[index];
  if (!item) return;
  item.action();
  globalSearchInput.value = "";
  globalSearchResults.classList.add("is-hidden");
  globalSearchResults.innerHTML = "";
  recordActivity("Recherche globale", `${item.type} - ${item.title}`);
}

function populateProductRefs() {
  productRefs.innerHTML = "";
  products.forEach((product) => {
    const option = document.createElement("option");
    option.value = product.ref;
    option.label = `${product.ref} - ${product.name} - ${product.gencod}`;
    productRefs.appendChild(option);
  });
}

function renderClientSuggestions(query) {
  const cleanQuery = normalize(query.trim());
  clientSuggestions.innerHTML = "";

  if (!cleanQuery) {
    resetOrder();
    clientSuggestions.classList.remove("is-open");
    return;
  }

  const matches = visibleClients
    .filter((client) => {
      const searchable = [
        client.code,
        client.name,
        client.billingCity,
        client.billingZip,
        client.deliveryCity,
        client.deliveryZip,
        client.sector,
      ].join(" ");
      return normalize(searchable).includes(cleanQuery);
    })
    .slice(0, 10);

  if (!matches.length) {
    clientSuggestions.classList.remove("is-open");
    return;
  }

  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectClient(client));
    clientSuggestions.appendChild(button);
  });

  clientSuggestions.classList.add("is-open");
}

function getClientsForUser(user) {
  if (user?.role === "admin") {
    return allClients.filter(isAllowedTourClient);
  }
  const allowedSectors = new Set((user.sectors || [user.sector]).map(normalize));
  return allClients.filter((client) => allowedSectors.has(normalize(client.sector)));
}

function isTrainingAccount(user = currentUser) {
  return Boolean(user && (user.training || user.id === "formation"));
}

function getTutorialStorageKey() {
  return `${tutorialProgressStorageKey}:${currentUser?.id || "formation"}`;
}

function getTutorialProgress() {
  try {
    const stored = JSON.parse(localStorage.getItem(getTutorialStorageKey()) || "[]");
    return new Set(Array.isArray(stored) ? stored : []);
  } catch (error) {
    return new Set();
  }
}

function saveTutorialProgress(doneSet) {
  try {
    localStorage.setItem(getTutorialStorageKey(), JSON.stringify([...doneSet]));
  } catch (error) {
    // La formation reste utilisable même si le navigateur bloque le stockage local.
  }
}

function setTutorialStepDone(stepId, done = true) {
  if (!isTrainingAccount()) return;
  const progress = getTutorialProgress();
  if (done) progress.add(stepId);
  else progress.delete(stepId);
  saveTutorialProgress(progress);
  renderTutorial();
}

function renderTutorial() {
  if (!tutorialSteps) return;
  const progress = getTutorialProgress();
  const total = tutorialStepsConfig.length;
  const doneCount = tutorialStepsConfig.filter((step) => progress.has(step.id)).length;
  const percent = total ? Math.round((doneCount / total) * 100) : 0;
  if (tutorialProgressBar) tutorialProgressBar.style.width = `${percent}%`;
  if (tutorialProgressText) {
    tutorialProgressText.textContent = `${doneCount} / ${total} étape${doneCount > 1 ? "s" : ""} validée${doneCount > 1 ? "s" : ""}`;
  }
  tutorialSteps.innerHTML = tutorialStepsConfig.map((step) => {
    const done = progress.has(step.id);
    return `
      <article class="tutorial-step-card ${done ? "is-done" : ""}" data-tutorial-step="${escapeHtml(step.id)}">
        <div class="tutorial-step-visual" aria-hidden="true">${escapeHtml(step.icon)}</div>
        <div class="tutorial-step-content">
          <div class="tutorial-step-title">
            <h3>${escapeHtml(step.title)}</h3>
            <span>${done ? "Validé" : "À faire"}</span>
          </div>
          <p>${escapeHtml(step.action)}</p>
          <small>${escapeHtml(step.result)}</small>
          <div class="tutorial-actions">
            <button class="ghost-button" type="button" data-tutorial-open="${escapeHtml(step.id)}">Ouvrir l'onglet</button>
            <button class="primary-button" type="button" data-tutorial-complete="${escapeHtml(step.id)}">${done ? "Validé" : "J'ai réussi"}</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function openTutorialStep(stepId) {
  const step = tutorialStepsConfig.find((item) => item.id === stepId);
  if (!step) return;
  setActiveTab(step.tab);
}

function markTutorialTabDone(tabName) {
  if (!isTrainingAccount()) return;
  const step = tutorialStepsConfig.find((item) => item.tab === tabName);
  if (step) setTutorialStepDone(step.id, true);
}

function showTrainingStatus(element, message) {
  if (element) {
    element.className = "tarif-send-status is-success";
    element.textContent = message || "Mode formation : action validée, aucun envoi réel.";
  }
}

function arrangeTabsForUser(user) {
  if (!appTabs) return;
  if (user?.role === "admin") {
    // Ordre demandé : Journal de bord, Statistiques, Direction (position 3),
    // puis le reste ; Anti-érosion juste après Consulting ; Prospection en dernier.
    const firstTab = appTabs.querySelector(".tab-button");
    appTabs.insertBefore(adminCheckingTab, firstTab);
    appTabs.insertBefore(statsTab, adminCheckingTab.nextSibling);
    let lastTab = statsTab;
    if (adminDirectionTab) {
      appTabs.insertBefore(adminDirectionTab, lastTab.nextSibling);
      lastTab = adminDirectionTab;
    }
    if (relanceTab) {
      appTabs.insertBefore(relanceTab, lastTab.nextSibling);
      lastTab = relanceTab;
    }
    if (guideTab) {
      appTabs.insertBefore(guideTab, lastTab.nextSibling);
      lastTab = guideTab;
    }
    appTabs.insertBefore(adminPrenetTab, lastTab.nextSibling);
    lastTab = adminPrenetTab;
    appTabs.insertBefore(adminPurchaseTab, lastTab.nextSibling);
    lastTab = adminPurchaseTab;
    if (adminOffrePrixTab) {
      appTabs.insertBefore(adminOffrePrixTab, lastTab.nextSibling);
      lastTab = adminOffrePrixTab;
    }
    if (adminOrderTab) {
      appTabs.insertBefore(adminOrderTab, lastTab.nextSibling);
      lastTab = adminOrderTab;
    }
    if (historyTab) {
      appTabs.insertBefore(historyTab, lastTab.nextSibling);
      lastTab = historyTab;
    }
    appTabs.insertBefore(adminExecutiveExpensesTab, lastTab.nextSibling);
    lastTab = adminExecutiveExpensesTab;
    appTabs.insertBefore(adminTab, lastTab.nextSibling);
    lastTab = adminTab;
    appTabs.insertBefore(antiErosionTab, lastTab.nextSibling);
    lastTab = antiErosionTab;
    appTabs.insertBefore(adminCentralesTab, lastTab.nextSibling);
    lastTab = adminCentralesTab;
    appTabs.insertBefore(tourTab, lastTab.nextSibling);
    lastTab = tourTab;
    appTabs.insertBefore(adminRuptureTab, lastTab.nextSibling);
    lastTab = adminRuptureTab;
    appTabs.insertBefore(adminStockTab, lastTab.nextSibling);
    lastTab = adminStockTab;
    appTabs.insertBefore(backlogTab, lastTab.nextSibling);
    lastTab = backlogTab;
    appTabs.insertBefore(prospectionTab, lastTab.nextSibling);
    return;
  }
  [
    ...(isTrainingAccount(user) ? [tutorialTab] : []),
    homeTab,
    client360Tab,
    statsTab,
    ...(relanceTab ? [relanceTab] : []),
    antiErosionTab,
    orderTab,
    historyTab,
    quoteTab,
    sampleTab,
    expensesTab,
    notesTab,
    prospectionTab,
    promotionTab,
    tarifTab,
    ...(guideTab ? [guideTab] : []),
    tourTab,
    prenetTab,
    backlogTab,
  ].forEach((tab) => appTabs.appendChild(tab));
  appTabs.appendChild(adminTab);
  appTabs.appendChild(adminCheckingTab);
  appTabs.appendChild(adminExecutiveExpensesTab);
  appTabs.appendChild(adminPrenetTab);
  appTabs.appendChild(adminPurchaseTab);
  if (adminDirectionTab) appTabs.appendChild(adminDirectionTab);
  appTabs.appendChild(adminRuptureTab);
  appTabs.appendChild(adminStockTab);
  if (adminOrderTab) appTabs.appendChild(adminOrderTab);
  appTabs.appendChild(problemTab);
}

function normalizeBacklogType(value) {
  const clean = normalize(value || "");
  if (clean.includes("repris") || clean.includes("retour") || clean.includes("recuper")) return "reprise";
  return "reliquat";
}

function getBacklogSectorKey(value) {
  return normalize(value || "").replace(/^secteur\s*/, "").replace(/^0+/, "").toLowerCase();
}

function getBacklogClientMatch(item) {
  const itemClientCode = normalize(item.clientCode || item.codeClient || item.code || item.referenceClient || item.refClient || "");
  const itemClientName = normalize(item.clientName || item.client || item.nomClient || "");
  return visibleClients.find((client) => {
    if (itemClientCode && normalize(client.code) === itemClientCode) return true;
    return itemClientName && normalize(client.name) === itemClientName;
  });
}

function isBacklogItemForCurrentUser(item) {
  if (!currentUser) return false;
  if (currentUser.role === "admin") return true;
  const allowedSectors = new Set((currentUser.sectors || [currentUser.sector]).map(getBacklogSectorKey));
  const itemSector = getBacklogSectorKey(item.sector || item.secteur || "");
  if (itemSector && allowedSectors.has(itemSector)) return true;
  const client = getBacklogClientMatch(item);
  return client ? allowedSectors.has(getBacklogSectorKey(client.sector)) : false;
}

function normalizeBacklogItem(item) {
  const client = getBacklogClientMatch(item);
  const itemType = item.type === "litige" ? "litige" : "reliquat";
  const id = item.id || `${itemType}-${item.date || ""}-${item.orderNumber || item.numeroCommande || item.commande || ""}-${item.clientCode || item.client || ""}-${item.reference || item.ref || ""}-${item.product || item.produit || ""}-${item.quantity || item.quantite || ""}`;
  const resolved = itemType === "litige" ? Boolean(item.resolved) : false;
  return {
    id,
    type: itemType,
    resolved,
    statusText: item.statusText || item.statut || item.etat || (itemType === "litige" ? (resolved ? "Résolu" : "En cours") : ""),
    date: item.date || item.createdAt || item.jour || "",
    orderNumber: item.orderNumber || item.numeroCommande || item.commande || item.order || "",
    sector: item.sector || item.secteur || client?.sector || "",
    clientCode: item.clientCode || item.codeClient || item.code || item.referenceClient || item.refClient || client?.code || "",
    clientName: item.clientName || item.client || item.nomClient || client?.name || "",
    product: item.product || item.produit || item.designation || item.article || "",
    reference: item.reference || item.ref || item.codeArticle || "",
    quantity: item.quantity || item.quantite || item.qty || "",
    reason: item.reason || item.raison || item.motif || "",
    errorBy: item.errorBy || item.erreur || item.responsable || "",
    creditNote: item.creditNote || item.avoir || item.numeroAvoir || "",
    detail: item.detail || item.commentaire || item.note || item.motif || "",
  };
}

function backlogUserKey(baseKey) {
  return `${baseKey}:${currentUser?.id || "default"}`;
}

function readBacklogState(baseKey) {
  try {
    return JSON.parse(localStorage.getItem(backlogUserKey(baseKey)) || "{}");
  } catch (error) {
    localStorage.removeItem(backlogUserKey(baseKey));
    return {};
  }
}

function writeBacklogState(baseKey, state) {
  localStorage.setItem(backlogUserKey(baseKey), JSON.stringify(state || {}));
}

function isBacklogDone(id) {
  return Boolean(readBacklogState(backlogDoneStorageKey)[id]);
}

function isBacklogHidden(id) {
  return Boolean(readBacklogState(backlogHiddenStorageKey)[id]);
}

function setBacklogDone(id, done) {
  const state = readBacklogState(backlogDoneStorageKey);
  if (done) state[id] = true;
  else delete state[id];
  writeBacklogState(backlogDoneStorageKey, state);
}

function hideBacklogItem(id) {
  const hidden = readBacklogState(backlogHiddenStorageKey);
  hidden[id] = true;
  writeBacklogState(backlogHiddenStorageKey, hidden);
  const done = readBacklogState(backlogDoneStorageKey);
  delete done[id];
  writeBacklogState(backlogDoneStorageKey, done);
}

function configureBacklogForUser(isAdmin) {
  backlogSectorField?.classList.toggle("is-hidden", !isAdmin);
  backlogTypeField?.classList.toggle("is-hidden", !isAdmin);
  backlogSectorField?.closest(".backlog-toolbar")?.classList.toggle("is-admin", isAdmin);
  if (backlogHelper) {
    backlogHelper.textContent = isAdmin
      ? "Tous les reliquats et litiges du fichier Drive, tous secteurs confondus. Filtrez par secteur ou par type."
      : "Consultez les commandes en souffrance et les litiges clients de votre secteur.";
  }
  if (backlogRemainderScope) backlogRemainderScope.textContent = isAdmin ? "Tous secteurs" : "Sur votre secteur";
  if (!isAdmin) {
    if (backlogSectorFilter) backlogSectorFilter.value = "all";
    if (backlogTypeFilter) backlogTypeFilter.value = "all";
    if (backlogTypeSelect) backlogTypeSelect.value = "all";
  }
}

function renderBacklogSectorOptions() {
  if (!backlogSectorFilter || currentUser?.role !== "admin") return;
  const current = backlogSectorFilter.value || "all";
  const sectors = [...new Set(backlogItemsCache.map(normalizeBacklogItem).map((item) => item.sector).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  backlogSectorFilter.innerHTML = `<option value="all">Tous les secteurs</option>${sectors.map((sector) => `<option value="${escapeHtml(sector)}">${escapeHtml(sector)}</option>`).join("")}`;
  backlogSectorFilter.value = sectors.includes(current) ? current : "all";
}

function getFilteredBacklogItems() {
  const query = normalize(backlogSearch?.value || "");
  const typeFilter = backlogTypeFilter?.value || "all";
  const sectorFilter = currentUser?.role === "admin" ? (backlogSectorFilter?.value || "all") : "all";
  return backlogItemsCache
    .map(normalizeBacklogItem)
    .filter(isBacklogItemForCurrentUser)
    .filter((item) => !isBacklogHidden(item.id))
    .filter((item) => typeFilter === "all" || item.type === typeFilter)
    .filter((item) => !(isBacklogHidingResolved() && item.type === "litige" && item.resolved))
    .filter((item) => sectorFilter === "all" || getBacklogSectorKey(item.sector) === getBacklogSectorKey(sectorFilter))
    .filter((item) => {
      if (!query) return true;
      return normalize([
        item.date,
        item.type,
        item.orderNumber,
        item.sector,
        item.clientCode,
        item.clientName,
        item.reference,
        item.product,
        item.quantity,
        item.reason,
        item.errorBy,
        item.creditNote,
        item.statusText,
        item.detail,
      ].join(" ")).includes(query);
    })
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""), "fr", { numeric: true }));
}

function renderBacklog() {
  if (!backlogBody) return;
  renderBacklogSectorOptions();
  syncBacklogHideResolvedButton();
  const adminSector = currentUser?.role === "admin" ? (backlogSectorFilter?.value || "all") : "all";
  const sectorItems = backlogItemsCache.map(normalizeBacklogItem).filter(isBacklogItemForCurrentUser).filter((item) => !isBacklogHidden(item.id))
    .filter((item) => adminSector === "all" || getBacklogSectorKey(item.sector) === getBacklogSectorKey(adminSector));
  const filteredItems = getFilteredBacklogItems();
  const reliquatCount = sectorItems.filter((item) => item.type === "reliquat").length;
  const openLitigeCount = sectorItems.filter((item) => item.type === "litige" && !item.resolved).length;
  const resolvedLitigeCount = sectorItems.filter((item) => item.type === "litige" && item.resolved).length;
  backlogRemainderCount.textContent = String(reliquatCount);
  backlogReturnCount.textContent = String(openLitigeCount);
  backlogTotalCount.textContent = String(resolvedLitigeCount);

  if (!backlogItemsCache.length) {
    backlogBody.innerHTML = `<tr><td colspan="9" class="backlog-empty">Aucune donnée chargée pour le moment. Clique sur Actualiser pour lire le fichier Drive.</td></tr>`;
    return;
  }

  backlogBody.innerHTML = filteredItems.length
    ? filteredItems.map((item) => {
      const isLitige = item.type === "litige";
      const rowClass = isLitige ? (item.resolved ? "is-litige-resolved" : "is-litige-open") : "";
      const badgeClass = isLitige ? (item.resolved ? "is-litige-resolved" : "is-litige-open") : "is-remainder";
      const badgeLabel = isLitige ? (item.resolved ? "Litige résolu" : "Litige en cours") : "Souffrance";
      const subject = isLitige ? (item.reason || item.product || "Litige client") : (item.product || "-");
      const quantityOrCredit = item.creditNote || item.quantity || "-";
      const litigeDetails = [item.errorBy ? `Erreur : ${item.errorBy}` : "", item.creditNote ? `Avoir : ${item.creditNote}` : "", item.detail].filter(Boolean).join(" · ");
      return `
      <tr class="${rowClass}">
        <td><strong>${escapeHtml(item.date || "-")}</strong><small>${escapeHtml(item.sector || "")}</small></td>
        <td><span class="backlog-badge ${badgeClass}">${escapeHtml(badgeLabel)}</span></td>
        <td><strong>${escapeHtml(item.orderNumber || "-")}</strong></td>
        <td><strong>${escapeHtml(item.clientName || "-")}</strong><small>${escapeHtml(item.clientCode || "")}</small></td>
        <td><strong>${escapeHtml(subject)}</strong><small>${escapeHtml(item.reference || "")}</small></td>
        <td><strong>${escapeHtml(quantityOrCredit)}</strong></td>
        <td>${escapeHtml(isLitige ? (litigeDetails || "-") : (item.detail || "-"))}</td>
        <td class="backlog-done-cell">
          ${isLitige ? `<span class="backlog-status-chip ${item.resolved ? "is-resolved" : "is-open"}">${escapeHtml(item.statusText || (item.resolved ? "Résolu" : "En cours"))}</span>` : `<label class="backlog-done-check">
            <input type="checkbox" data-backlog-done="${escapeHtml(item.id)}" ${isBacklogDone(item.id) ? "checked" : ""} />
            <span>Fait</span>
          </label>`}
        </td>
        <td class="backlog-action-cell"><button class="icon-button backlog-delete-button" type="button" data-backlog-hide="${escapeHtml(item.id)}" aria-label="Masquer cette ligne">&times;</button></td>
      </tr>
    `;
    }).join("")
    : `<tr><td colspan="9" class="backlog-empty">Aucun reliquat ou litige trouvé avec ce filtre.</td></tr>`;
}

async function loadBacklogItems(silent = false) {
  if (!backlogStatus || !refreshBacklog) return;
  if (!silent) {
    backlogStatus.textContent = "Actualisation…";
    refreshBacklog.disabled = true;
  }
  try {
    const result = await postService({ action: "getReliquatsReprises", token: currentSessionToken });
    backlogItemsCache = Array.isArray(result.items) ? result.items : [];
    const updatedAt = result.updatedAt || window.RELIQUATS_DATA?.updatedAt || "Drive";
    backlogStatus.textContent = `À jour · ${updatedAt}`;
  } catch (error) {
    if (!silent) backlogStatus.textContent = backlogItemsCache.length ? "Données locales" : "Drive à connecter";
  } finally {
    if (!silent) refreshBacklog.disabled = false;
    renderBacklog();
  }
}

function stopDriveAutoRefresh() {
  if (driveAutoRefreshTimer) {
    clearInterval(driveAutoRefreshTimer);
    driveAutoRefreshTimer = null;
  }
}

function startDriveAutoRefresh() {
  stopDriveAutoRefresh();
  if (!currentSessionToken) return;
  driveAutoRefreshTimer = setInterval(() => {
    if (document.hidden || !currentSessionToken) return;
    loadDashboardStatsFromDrive();
    if (currentUser?.role === "admin") return;
    loadBacklogItems(true);
    loadClientArticleStatsFromDrive();
  }, driveAutoRefreshMs);
}

function closePasswordReset() {
  passwordResetCard.classList.add("is-hidden");
  loginForm.classList.remove("is-hidden");
  passwordResetRequestForm.reset();
  passwordResetConfirmForm.reset();
  passwordResetRequestForm.classList.remove("is-hidden");
  passwordResetConfirmForm.classList.add("is-hidden");
  passwordResetStatus.textContent = "";
  passwordResetStatus.className = "reset-status";
  requestAnimationFrame(() => loginId.focus());
}

function openPasswordReset() {
  loginForm.classList.add("is-hidden");
  passwordResetCard.classList.remove("is-hidden");
  passwordResetStatus.textContent = "";
  passwordResetStatus.className = "reset-status";
  if (loginId.value.includes("@")) passwordResetEmail.value = loginId.value.trim();
  requestAnimationFrame(() => passwordResetEmail.focus());
}

function showLogin() {
  const previousUserId = currentUser?.id || "";
  if (previousUserId) {
    sessionStorage.removeItem(secureDataCacheKey(previousUserId));
    sessionStorage.removeItem(`${dashboardStatsCacheKey}:${previousUserId}`);
    localStorage.removeItem(secureDataCacheKey(previousUserId));
    localStorage.removeItem(`${dashboardStatsCacheKey}:${previousUserId}`);
  }
  stopDriveAutoRefresh();
  executiveExpenseServerDrafts = null;
  adminCentralesLoadedForNotifications = false;
  adminDirectionDeliveriesTriggered = false;
  currentUser = null;
  currentSessionToken = "";
  visibleClients = [];
  activeHistoryOrderId = null;
  sessionStorage.removeItem(sessionStorageKey);
  localStorage.removeItem(rememberedSessionKey);
  loginView.classList.remove("is-hidden");
  appView.classList.add("is-hidden");
  loginId.value = "";
  loginPassword.value = "";
  loginPassword.type = "password";
  if (toggleLoginPassword) {
    toggleLoginPassword.textContent = "Voir";
    toggleLoginPassword.setAttribute("aria-label", "Afficher le mot de passe");
    toggleLoginPassword.setAttribute("aria-pressed", "false");
  }
  rememberLogin.checked = false;
  loginError.textContent = "";
  loginError.className = "login-error";
  resetLoginProgress();
  closePasswordReset();
  resetOrder(false);
  renderPrenetEmpty();
  renderNotesEmpty();
  resetTarifForm();
  clearSecureAppData();
  requestAnimationFrame(() => loginId.focus());
}

function splitUserSectors(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  return String(value)
    .split(/[,+/;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getKnownUserProfile(user = {}) {
  const id = normalize(user.id || user.identifier || user.login || "");
  const email = normalize(user.email || "");
  const name = normalize(user.name || user.displayName || user.userName || "");
  return knownUserProfiles.find((profile) => {
    if (id && normalize(profile.id) === id) return true;
    if (email && normalize(profile.email || "") === email) return true;
    if (name && normalize(profile.name) === name) return true;
    return false;
  }) || null;
}

function normalizeSessionUser(user = {}, token = "") {
  const profile = getKnownUserProfile(user);
  const merged = { ...(profile || {}), ...user };
  const sectors = [
    ...splitUserSectors(profile?.sectors),
    ...splitUserSectors(user.sectors),
    ...splitUserSectors(user.sector),
    ...splitUserSectors(user.secteur),
  ]
    .map((sector) => normalizeStatsSector(sector) || sector)
    .filter(Boolean);
  const uniqueSectors = [...new Set(sectors)];
  const id = merged.id || profile?.id || merged.identifier || merged.login || "";
  const name = merged.name || merged.displayName || merged.userName || profile?.name || id || "Commercial";
  const role = merged.role || profile?.role || "commercial";
  return {
    ...merged,
    id,
    name,
    role,
    sectors: role === "admin" ? [] : uniqueSectors,
    sector: uniqueSectors[0] || merged.sector || "",
    token,
    training: Boolean(merged.training || profile?.training),
  };
}

function isLocalAdminSession(user = currentUser, token = currentSessionToken) {
  return user?.role === "admin" && token === localAdminToken;
}

function getLaunchTabFromUrl() {
  try {
    const rawTab = new URLSearchParams(window.location.search).get("tab") || "";
    const aliases = {
      commande: "order",
      client: "client360",
      echantillon: "sample",
      echantillons: "sample",
      promos: "promotion",
      promotions: "promotion",
      tournee: "tour",
      tournees: "tour",
    };
    const tab = aliases[rawTab] || rawTab;
    const allowedTabs = new Set([
      "home",
      "client360",
      "stats",
      "antiErosion",
      "order",
      "quote",
      "sample",
      "expenses",
      "notes",
      "tour",
      "backlog",
      "prenet",
      "tarif",
      "promotion",
      "prospection",
      "problem",
      "admin",
      "adminChecking",
      "adminExecutiveExpenses",
      "adminPrenet",
    ]);
    return allowedTabs.has(tab) ? tab : "";
  } catch (error) {
    return "";
  }
}

function getLaunchTabForUser(user) {
  const tab = getLaunchTabFromUrl();
  if (!tab) return "";
  const adminTabs = new Set(["admin", "adminChecking", "adminExecutiveExpenses", "adminPrenet", "stats", "antiErosion", "prospection", "tour", "history", "backlog"]);
  const commercialTabs = new Set(["home", "client360", "stats", "antiErosion", "order", "history", "quote", "sample", "expenses", "notes", "tour", "backlog", "prenet", "tarif", "promotion", "prospection", "problem"]);
  return user.role === "admin"
    ? (adminTabs.has(tab) ? tab : "")
    : (commercialTabs.has(tab) ? tab : "");
}

function showApp(user, token = user.token || "") {
  const normalizedUser = normalizeSessionUser(user, token);
  currentSessionToken = token;
  currentUser = normalizedUser;
  activeDashboardSector = currentUser.sectors[0] || null;
  visibleClients = getClientsForUser(currentUser);
  const remembered = Boolean(user.remember || rememberLogin.checked);
  const storedUser = {
    id: currentUser.id,
    name: currentUser.name,
    role: currentUser.role,
    sectors: [...(currentUser.sectors || [])],
    sector: currentUser.sector || "",
    training: Boolean(currentUser.training),
    token,
    remember: remembered,
  };
  sessionStorage.setItem(sessionStorageKey, JSON.stringify(storedUser));
  if (remembered) {
    localStorage.setItem(rememberedSessionKey, JSON.stringify(storedUser));
  } else {
    localStorage.removeItem(rememberedSessionKey);
  }
  sessionLabel.textContent = currentUser.role === "admin"
    ? "Schuller France - Administration"
    : `${currentUser.name} - ${currentUser.sectors.join(" + ") || "Secteur non défini"}`;
  loginView.classList.add("is-hidden");
  appView.classList.remove("is-hidden");

  const isAdmin = currentUser.role === "admin";
  arrangeTabsForUser(currentUser);
  tutorialTab?.classList.toggle("is-hidden", isAdmin || !isTrainingAccount(currentUser));
  [homeTab, orderTab, quoteTab, sampleTab, expensesTab, notesTab, prenetTab, tarifTab, promotionTab, client360Tab, problemTab].forEach((tab) => tab?.classList.toggle("is-hidden", isAdmin));
  // Reliquats & litiges : visible aussi cote administration, tous secteurs.
  backlogTab?.classList.remove("is-hidden");
  configureBacklogForUser(isAdmin);
  historyTab?.classList.remove("is-hidden");
  historyCommercialField?.classList.toggle("is-hidden", !isAdmin);
  if (historyDescription) historyDescription.textContent = isAdmin
    ? "Visualisez les commandes de tous les commerciaux, puis filtrez et triez la liste."
    : "Retrouvez les commandes livrées de vos clients et ouvrez le détail sans quitter la page.";
  deliveryOrderHistory = [];
  deliveryOrderHistoryLoaded = false;
  prospectionTab.classList.remove("is-hidden");
  statsTab.classList.remove("is-hidden");
  antiErosionTab?.classList.remove("is-hidden");
  tourTab.classList.remove("is-hidden");
  relanceTab?.classList.remove("is-hidden");
  guideTab?.classList.remove("is-hidden");
  adminTab.classList.toggle("is-hidden", !isAdmin);
  adminCheckingTab.classList.toggle("is-hidden", !isAdmin);
  adminExecutiveExpensesTab?.classList.toggle("is-hidden", !isAdmin);
  adminPrenetTab.classList.toggle("is-hidden", !isAdmin);
  adminPurchaseTab.classList.toggle("is-hidden", !isAdmin);
  adminDirectionTab?.classList.toggle("is-hidden", !isAdmin);
  adminRuptureTab?.classList.toggle("is-hidden", !isAdmin);
  adminStockTab?.classList.toggle("is-hidden", !isAdmin);
  adminCentralesTab.classList.toggle("is-hidden", !isAdmin);
  adminOffrePrixTab?.classList.toggle("is-hidden", !isAdmin);
  adminOrderTab?.classList.toggle("is-hidden", !isAdmin);
  prospectionRecords = mergeProspectionRecords(prospectionRecords);
  prospectionUsers = buildProspectionUsers(prospectionUsers);
  if (isAdmin) {
    selectedTourCodes = new Set();
    renderTourPlanner();
    setActiveTab("adminChecking");
    restoreDashboardStatsCache();
    loadDashboardStatsFromDrive();
    startDriveAutoRefresh();
    loadStockAlertThresholds().then(() => {
      renderStockAlertsList();
      renderDirectionAlerts();
    });
    loadOrdersFromServer();
    return;
  }

  resetOrder();
  renderDashboardSectorSwitch(currentUser);
  if (restoreDashboardStatsCache()) {
    renderDashboardSectorSwitch(currentUser);
    renderDashboard(currentUser);
  }
  renderDashboard(currentUser);
  // Une seule lecture Drive au démarrage. Les autres données sont chargées à
  // l'ouverture de leur onglet pour ne plus saturer Apps Script à la connexion.
  loadDashboardStatsFromDrive();
  startDriveAutoRefresh();
  renderHomeReminders();
  resetQuoteRequest();
  renderQuoteLines();
  renderQuoteHistory();
  resetSampleRequest();
  renderSampleLines();
  renderSampleHistory();
  resetExpenses();
  resetCommercialStatsFilters();
  renderPrenetEmpty();
  renderNotesEmpty();
  renderPromotionHistory();
  selectedTourCodes = new Set();
  renderTourPlanner();
  if (isTrainingAccount(currentUser)) {
    setDisplayMode("tablet");
    renderTutorial();
    setActiveTab("tutorial");
    renderOrderHistory();
    loadOrdersFromServer().then(renderOrderHistory);
    return;
  }
  setActiveTab(getLaunchTabForUser(currentUser) || "home");
  renderOrderHistory();
  loadOrdersFromServer().then(renderOrderHistory);
  restoreOrderDraft();
  maybeShowProspectionReminder();
  syncClientNotesFromServer();
}

function setLoginProgressStep(activeStep) {
  const order = ["auth", "data", "dashboard"];
  const activeIndex = order.indexOf(activeStep);
  loginProgressSteps.forEach((step) => {
    const stepIndex = order.indexOf(step.dataset.loginStep);
    step.classList.toggle("is-active", step.dataset.loginStep === activeStep);
    step.classList.toggle("is-done", stepIndex > -1 && activeIndex > -1 && stepIndex < activeIndex);
  });
}

function paintLoginProgress() {
  if (loginProgressBar) loginProgressBar.style.width = `${Math.round(loginProgressValue)}%`;
  if (loginProgressPercent) loginProgressPercent.textContent = `${Math.round(loginProgressValue)}%`;
}

function updateLoginProgress(target, title, detail, activeStep) {
  loginProgressTarget = Math.max(loginProgressTarget, Math.min(100, target));
  if (loginProgressTitle && title) loginProgressTitle.textContent = title;
  if (loginProgressDetail && detail) loginProgressDetail.textContent = detail;
  if (activeStep) setLoginProgressStep(activeStep);
  paintLoginProgress();
}

function startLoginProgress() {
  clearInterval(loginProgressTimer);
  loginProgressValue = 6;
  loginProgressTarget = 18;
  loginProgress?.classList.remove("is-hidden");
  setLoginProgressStep("auth");
  updateLoginProgress(18, "Connexion sécurisée", "Vérification de l'identifiant et du mot de passe...", "auth");
  loginProgressTimer = setInterval(() => {
    if (loginProgressTarget < 92) {
      loginProgressTarget = Math.min(92, loginProgressTarget + 0.45);
    }
    const maxSoftValue = Math.max(12, loginProgressTarget - 1);
    if (loginProgressValue < maxSoftValue) {
      loginProgressValue += Math.max(0.35, (maxSoftValue - loginProgressValue) * 0.07);
      paintLoginProgress();
    }
  }, 120);
}

function finishLoginProgress() {
  updateLoginProgress(100, "Ouverture du tableau de bord", "Votre espace est prêt.", "dashboard");
  loginProgressValue = 100;
  paintLoginProgress();
  clearInterval(loginProgressTimer);
  loginProgressTimer = null;
}

function waitForLoginProgressComplete() {
  return new Promise((resolve) => {
    clearInterval(loginProgressTimer);
    loginProgressTimer = setInterval(() => {
      loginProgressValue += Math.max(1.8, (100 - loginProgressValue) * 0.18);
      if (loginProgressValue >= 99.5) {
        finishLoginProgress();
        setTimeout(resolve, 220);
        return;
      }
      paintLoginProgress();
    }, 45);
  });
}

function resetLoginProgress() {
  clearInterval(loginProgressTimer);
  loginProgressTimer = null;
  loginProgressValue = 0;
  loginProgressTarget = 0;
  loginProgress?.classList.add("is-hidden");
  paintLoginProgress();
  setLoginProgressStep("auth");
}

async function submitLogin() {
  loginError.textContent = "";
  loginError.className = "login-error";
  loginSubmitButton.disabled = true;
  loginSubmitButton.textContent = "Connexion…";
  startLoginProgress();
  try {
    const result = await postService({
      action: "login",
      identifier: loginId.value.trim(),
      password: loginPassword.value,
      remember: rememberLogin.checked ? "1" : "",
    });
    loginProgressValue = Math.max(loginProgressValue, 32);
    updateLoginProgress(58, "Compte reconnu", "Chargement des clients, articles, tarifs et secteurs...", "data");
    if (result.user?.training || result.user?.id === "formation") {
      loginSubmitButton.textContent = "Ouverture du mode formation…";
      updateLoginProgress(96, "Mode formation prêt", "Préparation du parcours d'entraînement tablette...", "dashboard");
      await waitForLoginProgressComplete();
      showApp({ ...result.user, remember: rememberLogin.checked }, result.token);
      return;
    }
    const cached = restoreSecureDataCache(result.user?.id || "");
    if (!cached) {
      // La session est déjà valide : on ouvre l'application immédiatement et on
      // charge le gros catalogue Drive ensuite. L'utilisateur ne reste plus bloqué
      // à 91 % si Google Apps Script a un démarrage lent.
      loginSubmitButton.textContent = "Ouverture de votre espace…";
      updateLoginProgress(92, "Compte connecté", "Ouverture immédiate, synchronisation Drive en arrière-plan...", "dashboard");
    } else {
      updateLoginProgress(82, "Données locales prêtes", "Ouverture rapide avec les dernières données connues...", "data");
    }
    updateLoginProgress(96, "Préparation de l'interface", "Mise en place du tableau de bord...", "dashboard");
    await waitForLoginProgressComplete();
    showApp({ ...result.user, remember: rememberLogin.checked }, result.token);
    // Évite deux gros traitements Apps Script simultanés juste après la connexion.
    Promise.resolve(dashboardStatsLoadPromise)
      .catch(() => {})
      .finally(() => refreshSecureAppDataInBackground(result.token, result.user?.id || ""));
  } catch (error) {
    resetLoginProgress();
    loginError.textContent = error.message || "Connexion impossible.";
    loginPassword.select();
  } finally {
    loginSubmitButton.disabled = false;
    loginSubmitButton.textContent = "Se connecter";
  }
}

function togglePasswordVisibility() {
  const visible = loginPassword.type === "text";
  loginPassword.type = visible ? "password" : "text";
  toggleLoginPassword.textContent = visible ? "Voir" : "Masquer";
  toggleLoginPassword.setAttribute("aria-label", visible ? "Afficher le mot de passe" : "Masquer le mot de passe");
  toggleLoginPassword.setAttribute("aria-pressed", String(!visible));
  loginPassword.focus();
}

async function requestPasswordReset(event) {
  event.preventDefault();
  passwordResetStatus.textContent = "";
  passwordResetStatus.className = "reset-status";
  requestResetButton.disabled = true;
  requestResetButton.textContent = "Envoi en cours…";
  try {
    const result = await postService({ action: "requestReset", email: passwordResetEmail.value.trim() });
    passwordResetStatus.textContent = result.message;
    passwordResetStatus.classList.add("is-success");
    passwordResetRequestForm.classList.add("is-hidden");
    passwordResetConfirmForm.classList.remove("is-hidden");
    requestAnimationFrame(() => passwordResetCode.focus());
  } catch (error) {
    passwordResetStatus.textContent = error.message || "La demande n’a pas pu être envoyée.";
    passwordResetStatus.classList.add("is-error");
  } finally {
    requestResetButton.disabled = false;
    requestResetButton.textContent = "Recevoir mon code";
  }
}

async function confirmPasswordReset(event) {
  event.preventDefault();
  passwordResetStatus.textContent = "";
  passwordResetStatus.className = "reset-status";
  if (newPassword.value !== confirmNewPassword.value) {
    passwordResetStatus.textContent = "Les deux mots de passe ne correspondent pas.";
    passwordResetStatus.classList.add("is-error");
    confirmNewPassword.focus();
    return;
  }

  confirmResetButton.disabled = true;
  confirmResetButton.textContent = "Modification…";
  try {
    const result = await postService({
      action: "confirmReset",
      email: passwordResetEmail.value.trim(),
      code: passwordResetCode.value.trim(),
      newPassword: newPassword.value,
    });
    loginId.value = result.identifier || passwordResetEmail.value.trim();
    closePasswordReset();
    loginError.textContent = "Mot de passe modifié. Vous pouvez vous connecter.";
    loginError.classList.add("is-success");
    loginPassword.focus();
  } catch (error) {
    passwordResetStatus.textContent = error.message || "Le mot de passe n’a pas pu être modifié.";
    passwordResetStatus.classList.add("is-error");
  } finally {
    confirmResetButton.disabled = false;
    confirmResetButton.textContent = "Modifier mon mot de passe";
  }
}

async function restoreSession() {
  const savedUser = JSON.parse(localStorage.getItem(rememberedSessionKey) || sessionStorage.getItem(sessionStorageKey) || "null");
  if (!savedUser?.id) {
    loginView.classList.remove("is-hidden");
    appView.classList.add("is-hidden");
    requestAnimationFrame(() => loginId.focus());
    return;
  }

  rememberLogin.checked = Boolean(savedUser.remember);

  // Demarrage instantane : si on a deja des donnees locales pour cet utilisateur (dernier
  // chargement reussi), on ouvre l'app tout de suite avec ces donnees et on ne verifie la
  // session / ne rafraichit les donnees Drive qu'en arriere-plan, sans jamais bloquer
  // l'interface derriere un appel reseau vers Apps Script.
  const bootedFromCache = savedUser.token && restoreSecureDataCache(savedUser.id);
  if (bootedFromCache) {
    showApp(savedUser, savedUser.token);
    verifySessionInBackground(savedUser);
    return;
  }

  // Premiere ouverture sur cet appareil, ou cache expire : il faut attendre le reseau.
  try {
    loginError.textContent = "Reconnexion sécurisée...";
    loginError.className = "login-error";
    const restored = await postService({ action: "session", token: savedUser.token || "" });
    const verifiedUser = { ...restored.user, remember: Boolean(savedUser.remember) };
    restoreSecureDataCache(verifiedUser.id);
    showApp(verifiedUser, restored.token || "");
    Promise.resolve(dashboardStatsLoadPromise)
      .catch(() => {})
      .finally(() => refreshSecureAppDataInBackground(restored.token || "", verifiedUser.id));
    return;
  } catch (error) {
    sessionStorage.removeItem(sessionStorageKey);
    localStorage.removeItem(rememberedSessionKey);
    clearSecureAppData();
  }

  loginView.classList.remove("is-hidden");
  appView.classList.add("is-hidden");
  requestAnimationFrame(() => loginId.focus());
}

async function verifySessionInBackground(savedUser) {
  try {
    const restored = await postService({ action: "session", token: savedUser.token || "", background: true });
    const verifiedUser = normalizeSessionUser({ ...restored.user, remember: Boolean(savedUser.remember) }, restored.token || savedUser.token || "");
    currentSessionToken = verifiedUser.token;
    currentUser = verifiedUser;
    const storedUser = { ...verifiedUser, remember: Boolean(savedUser.remember) };
    sessionStorage.setItem(sessionStorageKey, JSON.stringify(storedUser));
    if (storedUser.remember) localStorage.setItem(rememberedSessionKey, JSON.stringify(storedUser));
    Promise.resolve(dashboardStatsLoadPromise)
      .catch(() => {})
      .finally(() => refreshSecureAppDataInBackground(currentSessionToken, verifiedUser.id));
  } catch (error) {
    // La verification n'a pas abouti. On ne deconnecte l'utilisateur que si le serveur a
    // explicitement refuse la session (token invalide/expire) : une simple coupure reseau ou
    // un delai depasse ne doit jamais lui faire perdre son travail en cours.
    if (error?.servicePayload) {
      showLogin();
      loginError.textContent = "Votre session a expiré, reconnectez-vous.";
      loginError.className = "login-error";
    }
  }
}

function selectClient(client) {
  selectedClient = client;
  clientSearch.value = client.name;
  clientSuggestions.classList.remove("is-open");
  recordActivity("Client sélectionné", `${client.name} (${client.code}) - ${client.sector}`);
  clientStatus.textContent = "Client selectionne";
  clientStatus.classList.add("is-ready");
  selectedClientBox.innerHTML = `
    <strong>${escapeHtml(client.name)}</strong>
    <span>${escapeHtml(client.code)}</span>
    <span>Facturation : ${escapeHtml(client.billingAddress)}</span>
    <span>${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)}</span>
    <span>Livraison : ${escapeHtml(client.deliveryAddress)}</span>
    <span>${escapeHtml(client.deliveryZip)} ${escapeHtml(client.deliveryCity)}</span>
    <span>${escapeHtml(client.sector)}</span>
    <span>${escapeHtml(client.phone)} - ${escapeHtml(client.email)}</span>
  `;
  updateSummary();
  saveOrderDraft();
}

function clearSelectedClient() {
  if (!selectedClient && !clientSearch.value) return;
  selectedClient = null;
  clientStatus.textContent = "Client non selectionne";
  clientStatus.classList.remove("is-ready");
  selectedClientBox.innerHTML = "<span>Aucun client choisi pour le moment.</span>";
  updateSummary();
  saveOrderDraft();
}

function saveOrderDraft() {
  if (!currentUser) return;
  const hasContent = selectedClient || orderNote.value.trim() || lines.some((line) => line.ref || Number(line.qty) !== 1);
  if (!hasContent) {
    localStorage.removeItem(`${orderDraftStorageKey}:${currentUser.id}`);
    return;
  }
  localStorage.setItem(`${orderDraftStorageKey}:${currentUser.id}`, JSON.stringify({
    savedAt: new Date().toISOString(),
    clientCode: selectedClient?.code || "",
    note: orderNote.value,
    lines,
  }));
  setSyncStatus("local", "Brouillon local");
}

function restoreOrderDraft() {
  if (!currentUser) return;
  try {
    const draft = JSON.parse(localStorage.getItem(`${orderDraftStorageKey}:${currentUser.id}`) || "null");
    if (!draft) return;
    const client = visibleClients.find((item) => item.code === draft.clientCode);
    if (client) selectClient(client);
    orderNote.value = draft.note || "";
    lines = Array.isArray(draft.lines) && draft.lines.length ? draft.lines : [{ id: crypto.randomUUID(), ref: "", qty: 1 }];
    renderLines();
    setSyncStatus("local", "Brouillon repris");
  } catch {
    localStorage.removeItem(`${orderDraftStorageKey}:${currentUser.id}`);
  }
}

function renderQuoteClientSuggestions(query) {
  const cleanQuery = normalize(query.trim());
  quoteClientSuggestions.innerHTML = "";

  if (!cleanQuery) {
    resetQuoteRequest();
    quoteClientSuggestions.classList.remove("is-open");
    return;
  }

  const matches = visibleClients
    .filter((client) => normalize([
      client.code,
      client.name,
      client.billingCity,
      client.billingZip,
      client.deliveryCity,
      client.deliveryZip,
      client.sector,
    ].join(" ")).includes(cleanQuery))
    .slice(0, 10);

  if (!matches.length) {
    quoteClientSuggestions.classList.remove("is-open");
    return;
  }

  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectQuoteClient(client));
    quoteClientSuggestions.appendChild(button);
  });

  quoteClientSuggestions.classList.add("is-open");
}

function selectQuoteClient(client) {
  quoteCustomerMode = "client";
  selectedQuoteClient = client;
  quoteClientSearch.value = client.name;
  quoteClientSuggestions.classList.remove("is-open");
  quoteStatus.textContent = "Client sélectionné";
  quoteStatus.classList.add("is-ready");
  quoteSelectedClient.innerHTML = `
    <strong>${escapeHtml(client.name)}</strong>
    <span>${escapeHtml(client.code)}</span>
    <span>${escapeHtml(client.billingAddress || client.deliveryAddress || "")}</span>
    <span>${escapeHtml(client.billingZip || client.deliveryZip || "")} ${escapeHtml(client.billingCity || client.deliveryCity || "")}</span>
    <span>${escapeHtml(client.sector)}</span>
  `;
  quoteSendStatus.textContent = "";
  recordActivity("Client devis sélectionné", `${client.name} (${client.code}) - ${client.sector}`);
}

function resetQuoteRequest() {
  selectedQuoteClient = null;
  quoteStatus.textContent = quoteCustomerMode === "prospect" ? "Prospect à renseigner" : "Client non sélectionné";
  quoteStatus.classList.remove("is-ready");
  quoteSelectedClient.innerHTML = quoteCustomerMode === "prospect"
    ? "<span>Renseignez au minimum le nom de l’entreprise ou du prospect.</span>"
    : "<span>Aucun client choisi pour le moment.</span>";
  quoteSendStatus.textContent = "";
  quoteSendStatus.className = "tarif-send-status";
}

function setQuoteCustomerMode(mode) {
  quoteCustomerMode = mode === "prospect" ? "prospect" : "client";
  document.querySelectorAll("[data-quote-customer-mode]").forEach((button) => {
    const active = button.dataset.quoteCustomerMode === quoteCustomerMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  quoteClientLookup?.classList.toggle("is-hidden", quoteCustomerMode === "prospect");
  quoteProspectForm?.classList.toggle("is-hidden", quoteCustomerMode !== "prospect");
  quoteClientSuggestions?.classList.remove("is-open");
  if (quoteCustomerMode === "prospect") quoteClientSearch.value = "";
  resetQuoteRequest();
  if (quoteCustomerMode === "prospect") {
    updateQuoteProspectClient();
    quoteProspectCompany?.focus();
  } else {
    quoteClientSearch?.focus();
  }
}

function updateQuoteProspectClient() {
  if (quoteCustomerMode !== "prospect") return;
  const name = quoteProspectCompany?.value.trim() || "";
  if (!name) {
    resetQuoteRequest();
    return;
  }
  const sectors = Array.isArray(currentUser?.sectors) ? currentUser.sectors.join(" + ") : "";
  selectedQuoteClient = {
    code: "PROSPECT",
    name,
    sector: sectors,
    billingAddress: quoteProspectAddress?.value.trim() || "",
    billingZip: quoteProspectZip?.value.trim() || "",
    billingCity: quoteProspectCity?.value.trim() || "",
    contact: quoteProspectContact?.value.trim() || "",
    phone: quoteProspectPhone?.value.trim() || "",
    email: quoteProspectEmail?.value.trim() || "",
    isProspect: true,
  };
  quoteStatus.textContent = "Prospect renseigné";
  quoteStatus.classList.add("is-ready");
  quoteSelectedClient.innerHTML = `
    <strong>${escapeHtml(name)}</strong>
    <span><b>Prospect hors base clients</b></span>
    ${selectedQuoteClient.contact ? `<span>Contact : ${escapeHtml(selectedQuoteClient.contact)}</span>` : ""}
    ${selectedQuoteClient.phone ? `<span>Tél. : ${escapeHtml(selectedQuoteClient.phone)}</span>` : ""}
    ${selectedQuoteClient.email ? `<span>E-mail : ${escapeHtml(selectedQuoteClient.email)}</span>` : ""}
    ${selectedQuoteClient.billingAddress ? `<span>${escapeHtml(selectedQuoteClient.billingAddress)}</span>` : ""}
    ${selectedQuoteClient.billingZip || selectedQuoteClient.billingCity ? `<span>${escapeHtml(`${selectedQuoteClient.billingZip} ${selectedQuoteClient.billingCity}`.trim())}</span>` : ""}
  `;
  quoteSendStatus.textContent = "";
  quoteSendStatus.className = "tarif-send-status";
}

function renderOffrePrixClientSuggestions(query) {
  if (!offrePrixClientSuggestions) return;
  const cleanQuery = normalize(query.trim());
  offrePrixClientSuggestions.innerHTML = "";
  if (!cleanQuery) {
    offrePrixClientSuggestions.classList.remove("is-open");
    return;
  }
  const source = getClientsForUser(currentUser);
  const matches = source
    .filter((client) => normalize([
      client.code,
      client.name,
      client.billingCity,
      client.billingZip,
      client.deliveryCity,
      client.deliveryZip,
      client.sector,
    ].join(" ")).includes(cleanQuery))
    .slice(0, 10);
  if (!matches.length) {
    offrePrixClientSuggestions.classList.remove("is-open");
    return;
  }
  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectOffrePrixClient(client));
    offrePrixClientSuggestions.appendChild(button);
  });
  offrePrixClientSuggestions.classList.add("is-open");
}

function selectOffrePrixClient(client) {
  offrePrixCustomerMode = "client";
  renderOffrePrixCustomerMode();
  selectedOffrePrixClient = client;
  if (offrePrixClientSearch) offrePrixClientSearch.value = client.name;
  offrePrixClientSuggestions?.classList.remove("is-open");
  if (offrePrixSelectedClient) {
    offrePrixSelectedClient.innerHTML = `
      <button class="selected-client-clear" type="button" data-role="offre-prix-clear-client" aria-label="D&eacute;selectionner le client">&times; D&eacute;selectionner</button>
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)}</span>
      <span>${escapeHtml(client.billingAddress || client.deliveryAddress || "")}</span>
      <span>${escapeHtml(client.billingZip || client.deliveryZip || "")} ${escapeHtml(client.billingCity || client.deliveryCity || "")}</span>
      <span>${escapeHtml(client.sector)}</span>
    `;
  }
  const clientEmail = getPrenetClientEmail(client);
  if (offrePrixEmail) {
    const current = offrePrixEmail.value.trim();
    if (!current || current === offrePrixAutoEmail) {
      offrePrixEmail.value = clientEmail;
      offrePrixAutoEmail = clientEmail;
    }
  }
  if (offrePrixStatus) offrePrixStatus.textContent = clientEmail ? "" : "Pas d'adresse e-mail enregistrée pour ce client : saisissez-la avant l'envoi.";
  recordActivity("Client offre de prix sélectionné", `${client.name} (${client.code}) - ${client.sector}`);
  renderOffrePrixLines();
}

function clearOffrePrixClient() {
  selectedOffrePrixClient = null;
  // Nouveau client = nouvelle offre (sauf offre rouverte depuis l'historique).
  if (offrePrixIdGenerated) { editingOfferId = null; offrePrixIdGenerated = false; }
  if (offrePrixEmail && offrePrixAutoEmail && offrePrixEmail.value.trim() === offrePrixAutoEmail) offrePrixEmail.value = "";
  offrePrixAutoEmail = "";
  if (offrePrixClientSearch) {
    offrePrixClientSearch.value = "";
  }
  [offrePrixProspectCompany, offrePrixProspectContact, offrePrixProspectPhone, offrePrixProspectEmail, offrePrixProspectAddress, offrePrixProspectZip, offrePrixProspectCity].forEach((field) => {
    if (field) field.value = "";
  });
  if (offrePrixSelectedClient) offrePrixSelectedClient.innerHTML = offrePrixCustomerMode === "prospect"
    ? "<span>Renseignez au minimum le nom de l’entreprise ou du prospect.</span>"
    : "<span>Aucun client choisi pour le moment.</span>";
  (offrePrixCustomerMode === "prospect" ? offrePrixProspectCompany : offrePrixClientSearch)?.focus();
}

function renderOffrePrixCustomerMode() {
  document.querySelectorAll("[data-offre-prix-customer-mode]").forEach((button) => {
    const active = button.dataset.offrePrixCustomerMode === offrePrixCustomerMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  offrePrixClientLookup?.classList.toggle("is-hidden", offrePrixCustomerMode === "prospect");
  offrePrixProspectForm?.classList.toggle("is-hidden", offrePrixCustomerMode !== "prospect");
  offrePrixClientSuggestions?.classList.remove("is-open");
}

function setOffrePrixCustomerMode(mode) {
  offrePrixCustomerMode = mode === "prospect" ? "prospect" : "client";
  renderOffrePrixCustomerMode();
  clearOffrePrixClient();
  if (offrePrixStatus) offrePrixStatus.textContent = "";
}

function updateOffrePrixProspectClient() {
  if (offrePrixCustomerMode !== "prospect") return;
  const name = offrePrixProspectCompany?.value.trim() || "";
  if (!name) {
    selectedOffrePrixClient = null;
    if (offrePrixSelectedClient) offrePrixSelectedClient.innerHTML = "<span>Renseignez au minimum le nom de l’entreprise ou du prospect.</span>";
    return;
  }
  const previousAutoEmail = offrePrixAutoEmail;
  selectedOffrePrixClient = {
    name,
    code: "PROSPECT",
    sector: "Prospect",
    billingAddress: offrePrixProspectAddress?.value.trim() || "",
    billingZip: offrePrixProspectZip?.value.trim() || "",
    billingCity: offrePrixProspectCity?.value.trim() || "",
    contact: offrePrixProspectContact?.value.trim() || "",
    phone: offrePrixProspectPhone?.value.trim() || "",
    email: offrePrixProspectEmail?.value.trim() || "",
    isProspect: true,
  };
  offrePrixSelectedClient.innerHTML = `
    <button class="selected-client-clear" type="button" data-role="offre-prix-clear-client" aria-label="Effacer le prospect">&times; Effacer</button>
    <strong>${escapeHtml(name)}</strong>
    <span><b>Prospect hors base clients</b></span>
    ${selectedOffrePrixClient.contact ? `<span>Contact : ${escapeHtml(selectedOffrePrixClient.contact)}</span>` : ""}
    ${selectedOffrePrixClient.phone ? `<span>Tél. : ${escapeHtml(selectedOffrePrixClient.phone)}</span>` : ""}
    ${selectedOffrePrixClient.email ? `<span>E-mail : ${escapeHtml(selectedOffrePrixClient.email)}</span>` : ""}
    ${selectedOffrePrixClient.billingAddress ? `<span>${escapeHtml(selectedOffrePrixClient.billingAddress)}</span>` : ""}
    ${selectedOffrePrixClient.billingZip || selectedOffrePrixClient.billingCity ? `<span>${escapeHtml(`${selectedOffrePrixClient.billingZip} ${selectedOffrePrixClient.billingCity}`.trim())}</span>` : ""}
  `;
  if (offrePrixEmail && (!offrePrixEmail.value.trim() || offrePrixEmail.value.trim() === previousAutoEmail)) {
    offrePrixEmail.value = selectedOffrePrixClient.email;
    offrePrixAutoEmail = selectedOffrePrixClient.email;
  }
  if (offrePrixStatus) offrePrixStatus.textContent = selectedOffrePrixClient.email ? "" : "Saisissez l’adresse e-mail du prospect avant l’envoi.";
}

function getOffrePrixEffectiveClient() {
  return selectedOffrePrixClient;
}

function addOffrePrixLine() {
  offrePrixLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, price: 0 });
  renderOffrePrixLines();
}

function clearOffrePrixLines() {
  const hasContent = offrePrixLineItems.some((line) => !isOffrePrixLineEmpty(line));
  if (hasContent && !confirm("Supprimer toutes les lignes de cette offre ?")) return;
  offrePrixLineItems = [];
  renderOffrePrixLines();
  if (offrePrixStatus) offrePrixStatus.textContent = "Toutes les lignes ont été supprimées.";
}

function isOffrePrixLineEmpty(line) {
  return !String(line?.ref || "").trim();
}

function ensureOffrePrixTrailingBlankLine() {
  if (!offrePrixLineItems.length) {
    offrePrixLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, price: 0 });
    return;
  }
  while (offrePrixLineItems.length > 1 && isOffrePrixLineEmpty(offrePrixLineItems[offrePrixLineItems.length - 1]) && isOffrePrixLineEmpty(offrePrixLineItems[offrePrixLineItems.length - 2])) {
    offrePrixLineItems.pop();
  }
  const lastLine = offrePrixLineItems[offrePrixLineItems.length - 1];
  if (String(lastLine.ref || "").trim()) {
    offrePrixLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, price: 0 });
  }
}

// Reorganisation des lignes (07/10/2026) : monter/descendre, inserer une ligne
// vide juste en dessous, ou glisser-deposer la ligne avec la poignee.
function moveOffrePrixLine(id, direction) {
  const index = offrePrixLineItems.findIndex((line) => line.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= offrePrixLineItems.length) return;
  const [line] = offrePrixLineItems.splice(index, 1);
  offrePrixLineItems.splice(target, 0, line);
  renderOffrePrixLines();
}

function insertOffrePrixLineAfter(id) {
  const index = offrePrixLineItems.findIndex((line) => line.id === id);
  const newLine = { id: crypto.randomUUID(), ref: "", qty: 1, price: 0 };
  offrePrixLineItems.splice(index < 0 ? offrePrixLineItems.length : index + 1, 0, newLine);
  renderOffrePrixLines();
  offrePrixLines?.querySelector(`[data-offre-line="${CSS.escape(newLine.id)}"] [data-offre-field="ref"]`)?.focus();
}

function dropOffrePrixLine(dragId, targetId, after) {
  if (!dragId || !targetId || dragId === targetId) return;
  const from = offrePrixLineItems.findIndex((line) => line.id === dragId);
  if (from < 0) return;
  const [line] = offrePrixLineItems.splice(from, 1);
  let to = offrePrixLineItems.findIndex((item) => item.id === targetId);
  if (to < 0) to = offrePrixLineItems.length; else if (after) to += 1;
  offrePrixLineItems.splice(to, 0, line);
  renderOffrePrixLines();
}

function removeOffrePrixLine(id) {
  offrePrixLineItems = offrePrixLineItems.filter((line) => line.id !== id);
  if (!offrePrixLineItems.length) addOffrePrixLine();
  else renderOffrePrixLines();
}

function updateOffrePrixLine(id, field, value) {
  const line = offrePrixLineItems.find((item) => item.id === id);
  if (!line) return;
  const row = offrePrixLines?.querySelector(`[data-offre-line="${CSS.escape(id)}"]`);
  const purchasePrice = getOffrePrixPurchasePrice(line.ref);
  if (field === "margin") {
    const marginPercent = parseOffrePrixMoney(value);
    const marginInput = row?.querySelector('[data-offre-field="margin"]');
    const canCalculate = purchasePrice != null && purchasePrice >= 0 && marginPercent != null && marginPercent < 100;
    if (marginInput) {
      if (!canCalculate && String(value).trim() !== "") marginInput.setAttribute("aria-invalid", "true");
      else marginInput.removeAttribute("aria-invalid");
    }
    if (canCalculate) {
      line.price = Math.round((purchasePrice / (1 - (marginPercent / 100))) * 100) / 100;
      const priceInput = row?.querySelector('[data-offre-field="price"]');
      if (priceInput) priceInput.value = Number(line.price).toFixed(2).replace(".", ",");
    }
  } else {
    line[field] = value;
    if (field === "qty") {
      const product = findProduct(line.ref);
      const quantity = Math.max(parseAmount(value), 0);
      if (product) {
        const automaticPrice = quantity > 0
          ? getOffrePrixUnitPrice(product, quantity)
          : Number(product.price) || 0;
        if (automaticPrice > 0) {
          line.price = automaticPrice;
          const priceInput = row?.querySelector('[data-offre-field="price"]');
          if (priceInput) priceInput.value = Number(automaticPrice).toFixed(2).replace(".", ",");
        }
        const prenetCell = row?.querySelector("[data-offre-prenet]");
        if (prenetCell) prenetCell.innerHTML = renderOffrePrixClientNetPrices(product, quantity);
      }
    }
  }
  if (row) {
    const sellingPrice = parseOffrePrixMoney(line.price) || 0;
    const margin = purchasePrice != null && sellingPrice > 0 ? 1 - (purchasePrice / sellingPrice) : null;
    const amount = sellingPrice * (Number(line.qty) || 0);
    const marginCell = row.querySelector("[data-offre-margin]");
    const marginInput = row.querySelector('[data-offre-field="margin"]');
    const amountCell = row.querySelector("[data-offre-amount]");
    if (field !== "margin" && marginInput) marginInput.value = margin == null ? "" : (margin * 100).toFixed(1).replace(".", ",");
    marginCell?.classList.toggle("is-low", margin != null && margin < 0.3);
    if (amountCell) amountCell.textContent = formatter.format(amount);
  }
  renderOffrePrixTotal();
}

function getOffrePrixPurchasePrice(ref) {
  const key = normalizeRefForMatchClient(ref);
  if (!key) return null;
  const diffRow = adminPurchaseLastDiff?.rows?.find((row) => normalizeRefForMatchClient(row.ref) === key);
  const catalogRow = findAdminPurchaseCatalogEntry(ref);
  const candidates = [diffRow?.newPa, diffRow?.oldPa, catalogRow?.newPa, catalogRow?.purchasePrice, catalogRow?.pa, catalogRow?.latestPa];
  const value = candidates.find((candidate) => candidate !== null && candidate !== undefined && isFinite(Number(candidate)));
  return value === undefined ? null : Number(value);
}

// Paliers de prix nets client (prenet) pour un produit donne, quel que soit l'ecran
// (offre de prix, saisie commande commercial ou admin) : liste triee des paliers
// quantite -> prix net, utilisee a la fois pour l'affichage informatif et pour le
// calcul du prix applique a la ligne.
function getClientNetPrices(client, product) {
  if (!client || !product) return [];
  const prenetClient = findPrenetClientForOrder(client);
  const productRef = normalize(product.ref || "");
  const productGencod = normalize(product.gencod || "");
  return getPrenetNewEntries(prenetClient)
    .filter((entry) => {
      const entryRef = normalize(entry.ref || entry.reference || "");
      const entryGencod = normalize(entry.gencod || entry.genCode || "");
      return (productRef && entryRef === productRef) || (productGencod && entryGencod === productGencod);
    })
    .map((entry) => ({
      quantity: getPrenetEntryQuantity(entry),
      price: parseAmount(entry.price ?? entry.netPrice ?? entry.prixNet ?? entry.prix),
    }))
    .filter((entry) => entry.price > 0)
    .sort((a, b) => a.quantity - b.quantity);
}

// activeQuantity (optionnel) : quantite actuellement saisie sur la ligne, pour surligner
// le palier reellement applique (meme logique que findPrenetEntryForProduct).
function renderClientNetPrices(client, product, activeQuantity = 0) {
  const entries = getClientNetPrices(client, product);
  if (!entries.length) return '<span class="offre-prix-no-prenet">Aucun</span>';
  const activeEntry = findPrenetEntryForProduct(client, product, activeQuantity);
  const activeQty = activeEntry ? getPrenetEntryQuantity(activeEntry) : null;
  return entries.map((entry) => {
    const quantity = entry.quantity > 0 ? `dès ${formatNumber(entry.quantity)}` : "sans seuil";
    const isActive = activeQty != null && entry.quantity === activeQty;
    return `<span class="offre-prix-prenet-line${isActive ? " is-active-prenet" : ""}"><strong>${formatter.format(entry.price)}</strong><small>${quantity}</small></span>`;
  }).join("");
}

function getOffrePrixClientNetPrices(product) {
  return getClientNetPrices(selectedOffrePrixClient, product);
}

function renderOffrePrixClientNetPrices(product, activeQuantity = 0) {
  return renderClientNetPrices(selectedOffrePrixClient, product, activeQuantity);
}

function getOffrePrixUnitPrice(product, quantity = 0) {
  if (!product) return 0;
  const prenetEntry = findPrenetEntryForProduct(selectedOffrePrixClient, product, quantity);
  const prenetPrice = parseAmount(prenetEntry?.price ?? prenetEntry?.netPrice ?? prenetEntry?.prixNet ?? prenetEntry?.prix);
  return prenetPrice > 0 ? prenetPrice : Number(product.price) || 0;
}

function applyOffrePrixReference(id, value) {
  const line = offrePrixLineItems.find((item) => item.id === id);
  if (!line) return;
  const product = findProduct(value);
  line.ref = product ? product.ref : value;
  if (product) {
    line.designation = product.name || "";
    line.qty = defaultQuantityForProduct(product);
    line.price = getOffrePrixUnitPrice(product, line.qty);
  }
  renderOffrePrixLines();
}

const OFFRE_GRIP_ICON = '<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></g></svg>';
const OFFRE_MORE_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="8" r="1.6"/><circle cx="8" cy="8" r="1.6"/><circle cx="13" cy="8" r="1.6"/></g></svg>';

// Menu d'actions d'une ligne (inserer, deplacer, dupliquer, supprimer).
let offrePrixLineMenu = null;
function closeOffrePrixLineMenu() {
  if (!offrePrixLineMenu) return;
  offrePrixLineMenu.remove();
  offrePrixLineMenu = null;
  document.querySelectorAll(".offre-line-menu-btn.is-open").forEach((button) => button.classList.remove("is-open"));
}

function openOffrePrixLineMenu(button) {
  const id = button.dataset.offreMenu;
  const wasOpen = button.classList.contains("is-open");
  closeOffrePrixLineMenu();
  if (wasOpen) return;
  const index = offrePrixLineItems.findIndex((line) => line.id === id);
  if (index < 0) return;
  const last = offrePrixLineItems.length - 1;
  const items = [
    { action: "insert-above", label: "Insérer une ligne au-dessus" },
    { action: "insert-below", label: "Insérer une ligne en dessous" },
    { action: "duplicate", label: "Dupliquer la ligne" },
    { sep: true },
    { action: "up", label: "Monter", disabled: index === 0 },
    { action: "down", label: "Descendre", disabled: index === last },
    { action: "top", label: "Placer en premier", disabled: index === 0 },
    { sep: true },
    { action: "remove", label: "Supprimer la ligne", danger: true },
  ];
  const menu = document.createElement("div");
  menu.className = "offre-line-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML = items.map((item) => item.sep
    ? '<div class="offre-line-menu-sep" role="separator"></div>'
    : `<button type="button" role="menuitem" data-offre-menu-action="${item.action}"${item.disabled ? " disabled" : ""} class="${item.danger ? "is-danger" : ""}">${escapeHtml(item.label)}</button>`).join("");
  document.body.appendChild(menu);
  const rect = button.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
  const top = rect.bottom + 6 + menuRect.height > window.innerHeight ? rect.top - menuRect.height - 6 : rect.bottom + 6;
  menu.style.top = `${Math.max(8, top)}px`;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, rect.right - menuRect.width))}px`;
  button.classList.add("is-open");
  offrePrixLineMenu = menu;
  menu.addEventListener("click", (event) => {
    const action = event.target.closest("[data-offre-menu-action]")?.dataset.offreMenuAction;
    if (!action) return;
    closeOffrePrixLineMenu();
    runOffrePrixLineAction(id, action);
  });
  menu.querySelector("button:not([disabled])")?.focus();
}

function runOffrePrixLineAction(id, action) {
  const index = offrePrixLineItems.findIndex((line) => line.id === id);
  if (index < 0) return;
  if (action === "insert-above") return insertOffrePrixLineAt(index);
  if (action === "insert-below") return insertOffrePrixLineAt(index + 1);
  if (action === "duplicate") {
    const copy = { ...offrePrixLineItems[index], id: crypto.randomUUID() };
    offrePrixLineItems.splice(index + 1, 0, copy);
    renderOffrePrixLines();
    return;
  }
  if (action === "up") return moveOffrePrixLine(id, -1);
  if (action === "down") return moveOffrePrixLine(id, 1);
  if (action === "top") {
    const [line] = offrePrixLineItems.splice(index, 1);
    offrePrixLineItems.unshift(line);
    renderOffrePrixLines();
    return;
  }
  if (action === "remove") removeOffrePrixLine(id);
}

function insertOffrePrixLineAt(position) {
  const newLine = { id: crypto.randomUUID(), ref: "", qty: 1, price: 0 };
  offrePrixLineItems.splice(Math.max(0, Math.min(position, offrePrixLineItems.length)), 0, newLine);
  renderOffrePrixLines();
  offrePrixLines?.querySelector(`[data-offre-line="${CSS.escape(newLine.id)}"] [data-offre-field="ref"]`)?.focus();
}

function renderOffrePrixLines() {
  closeOffrePrixLineMenu();
  ensureOffrePrixTrailingBlankLine();
  if (offrePrixLines) {
    offrePrixLines.innerHTML = offrePrixLineItems.map((line, index) => {
      const product = findProduct(line.ref);
      const amount = (parseOffrePrixMoney(line.price) || 0) * (Number(line.qty) || 0);
      const purchasePrice = getOffrePrixPurchasePrice(line.ref);
      const sellingPrice = parseOffrePrixMoney(line.price) || 0;
      const margin = purchasePrice != null && sellingPrice > 0 ? 1 - (purchasePrice / sellingPrice) : null;
      return `
        <tr data-offre-line="${escapeHtml(line.id)}">
          <td class="quote-ref-cell"><div class="offre-ref-wrap"><span class="offre-line-handle" draggable="true" data-offre-drag="${escapeHtml(line.id)}" title="Glisser pour déplacer la ligne" aria-hidden="true">${OFFRE_GRIP_ICON}</span><input type="text" value="${escapeHtml(line.ref)}" list="productRefs" placeholder="Référence ${index + 1}" data-offre-field="ref" /></div></td>
          <td class="quote-name-cell ${product || line.designation ? "" : "empty-product"}">${product ? escapeHtml(product.name) : line.designation ? escapeHtml(line.designation) : "Saisir une référence"}</td>
          <td class="quote-qty-cell"><input type="text" inputmode="numeric" pattern="[0-9]*" value="${escapeHtml(line.qty)}" data-offre-field="qty" aria-label="Quantité" /></td>
          <td class="numeric offre-prix-purchase">${purchasePrice == null ? "—" : `<strong>${formatter.format(purchasePrice)}</strong>`}</td>
          <td class="offre-prix-prenet" data-offre-prenet>${renderOffrePrixClientNetPrices(product, line.qty)}</td>
          <td class="quote-qty-cell"><input type="text" inputmode="decimal" value="${escapeHtml(line.price)}" data-offre-field="price" aria-label="Prix net HT" /></td>
          <td class="numeric offre-prix-margin${margin != null && margin < 0.3 ? " is-low" : ""}" data-offre-margin><label class="offre-prix-margin-input"><span class="is-visually-hidden">Marge en pourcentage</span><input type="text" inputmode="decimal" value="${margin == null ? "" : (margin * 100).toFixed(1).replace(".", ",")}" placeholder="—" data-offre-field="margin" aria-label="Marge en pourcentage" ${purchasePrice == null ? "disabled title=\"Prix d'achat indisponible\"" : ""} /><span aria-hidden="true">%</span></label></td>
          <td data-offre-amount>${formatter.format(amount)}</td>
          <td class="offre-line-actions">
            <button class="offre-line-menu-btn" type="button" data-offre-menu="${escapeHtml(line.id)}" aria-haspopup="menu" aria-label="Actions sur la ligne" title="Actions sur la ligne">${OFFRE_MORE_ICON}</button>
          </td>
        </tr>
      `;
    }).join("");
  }
  renderOffrePrixTotal();
}

function getOffrePrixRows() {
  return offrePrixLineItems
    .filter((line) => String(line.ref || "").trim())
    .map((line) => {
      const product = findProduct(line.ref);
      return {
        ref: line.ref,
        designation: product ? product.name : (line.designation || ""),
        quantity: Math.max(Number(line.qty) || 0, 0),
        price: parseOffrePrixMoney(line.price) || 0,
      };
    });
}

function renderOffrePrixTotal() {
  if (!offrePrixTotal) return;
  const rows = getOffrePrixRows();
  const total = rows.reduce((sum, row) => sum + row.price * row.quantity, 0);
  offrePrixTotal.textContent = formatter.format(total);
  if (!offrePrixMarginTotal) return;

  let totalMargin = 0;
  let knownRevenue = 0;
  let knownLines = 0;
  let eligibleLines = 0;
  rows.forEach((row) => {
    if (row.quantity <= 0 || row.price <= 0) return;
    eligibleLines += 1;
    const purchasePrice = getOffrePrixPurchasePrice(row.ref);
    if (purchasePrice == null) return;
    const revenue = row.price * row.quantity;
    totalMargin += (row.price - purchasePrice) * row.quantity;
    knownRevenue += revenue;
    knownLines += 1;
  });

  const marginPct = knownRevenue > 0 ? totalMargin / knownRevenue : null;
  const coverage = eligibleLines > 0 && knownLines < eligibleLines ? ` · calcul sur ${knownLines}/${eligibleLines} lignes` : "";
  offrePrixMarginTotal.textContent = marginPct == null
    ? "—"
    : `${formatter.format(totalMargin)} (${(marginPct * 100).toFixed(1).replace(".", ",")} %)${coverage}`;
  offrePrixMarginTotalLabel?.classList.toggle("is-low", marginPct != null && marginPct < 0.3);
  if (offrePrixMarginTotalLabel) {
    offrePrixMarginTotalLabel.title = coverage ? "Certaines lignes n'ont pas de prix d'achat disponible." : "Marge calculée sur le total net HT à partir des prix d'achat disponibles.";
  }
}

// Import d'un fichier dans l'offre de prix (30/09/2026).
// Corrige : les prix ecrits "4,15 €" ou "1.234,56" etaient lus comme 0 (le
// site reprenait alors le prix du tarif sans rien dire) ; la colonne prix
// pouvait etre "Prix brut"/"Montant" au lieu du "Prix net" ; la colonne
// reference pouvait etre un code EAN ou un code client ; l'en-tete n'etait
// cherche que sur la premiere ligne du fichier.
function parseOffrePrixMoney(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let text = String(value).replace(/[\s  ]/g, "").replace(/[^0-9,.\-]/g, "");
  if (!text || !/\d/.test(text)) return null;
  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // Le dernier separateur est la decimale, l'autre le separateur de milliers.
    text = lastComma > lastDot ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "");
  } else if (lastComma > -1) {
    text = text.replace(/,/g, (match, offset) => (offset === lastComma ? "." : ""));
  } else if ((text.match(/\./g) || []).length > 1) {
    const last = text.lastIndexOf(".");
    text = text.replace(/\./g, (match, offset) => (offset === last ? "." : ""));
  }
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function detectOffrePrixHeaderColumns(row) {
  // "P.U. HT" -> "p u ht", "Réf." -> "ref" : on ignore la ponctuation.
  const keys = (row || []).map((cell) => normalize(String(cell ?? "")).replace(/[^a-z0-9%]+/g, " ").trim());
  const pick = (groups, exclude = []) => {
    for (const patterns of groups) {
      const index = keys.findIndex((key) => key
        && patterns.some((pattern) => key === pattern || key.includes(pattern))
        && !exclude.some((bad) => key.includes(bad)));
      if (index > -1) return index;
    }
    return -1;
  };
  const refIdx = pick(
    [["reference", "ref article", "code article", "ref"], ["article", "sku", "code produit"], ["code"]],
    ["client", "ean", "gencod", "barre", "fournisseur", "postal", "designation"]
  );
  if (refIdx === -1) return null;
  const qtyIdx = pick([["quantite", "qte", "qty", "quantity"], ["nombre", "nb"]], ["prix", "unite de vente"]);
  const priceIdx = pick(
    [["prix net", "pu net", "net ht", "prix unitaire net"], ["prix unitaire", "pu ht", "p u", "pu"], ["prix", "price", "tarif", "net"]],
    ["total", "montant", "brut", "remise", "%", "quantite", "qte"]
  );
  return { refIdx, qtyIdx: qtyIdx === refIdx ? -1 : qtyIdx, priceIdx: priceIdx === refIdx ? -1 : priceIdx };
}

function splitOffrePrixTextRow(line) {
  if (line.includes("\t")) return line.split("\t");
  if (line.includes(";")) return line.split(";");
  if (line.includes(":")) return line.split(":");
  if (line.includes(",") && line.split(",").length <= 4) return line.split(",");
  return line.trim().split(/\s+/);
}

function parseOffrePrixImportMatrix(matrix) {
  const rows = (matrix || [])
    .map((row) => (Array.isArray(row) ? row : [row]))
    .map((row) => row.map((cell) => (cell === undefined || cell === null ? "" : (typeof cell === "number" ? cell : String(cell).trim()))))
    .filter((row) => row.some((cell) => cell !== ""));
  if (!rows.length) return [];

  let dataRows = rows;
  let columns = { refIdx: 0, qtyIdx: 1, priceIdx: 2 };
  // L'en-tete peut etre precede d'un titre, d'un logo ou de coordonnees.
  for (let index = 0; index < Math.min(rows.length, 15); index += 1) {
    const headerColumns = detectOffrePrixHeaderColumns(rows[index]);
    if (headerColumns) {
      columns = headerColumns;
      dataRows = rows.slice(index + 1);
      break;
    }
  }

  return dataRows
    .map((row) => {
      const rawRef = String(row[columns.refIdx] ?? "").trim();
      if (!rawRef) return null;
      // Lignes de total / sous-total en bas de tableau.
      if (/^(total|sous[\s-]?total|montant)/i.test(rawRef)) return null;
      const rawQty = columns.qtyIdx > -1 ? row[columns.qtyIdx] : "";
      const rawPrice = columns.priceIdx > -1 ? row[columns.priceIdx] : "";
      const qty = parseOffrePrixMoney(rawQty);
      const price = parseOffrePrixMoney(rawPrice);
      return {
        ref: rawRef,
        qty: qty != null ? Math.max(Math.round(qty), 0) : null,
        price: price != null && price >= 0 ? Math.round(price * 10000) / 10000 : null,
      };
    })
    .filter(Boolean);
}

function applyOffrePrixImportRows(parsedRows) {
  if (!parsedRows.length) return;
  const unmatched = [];
  const tariffPriced = [];
  parsedRows.forEach((row) => {
    const product = findProduct(row.ref);
    const qty = row.qty && row.qty > 0 ? row.qty : (product ? defaultQuantityForProduct(product) : 1);
    const price = row.price != null && row.price > 0 ? row.price : (product ? getOffrePrixUnitPrice(product, qty) : 0);
    if (!product) unmatched.push(row.ref);
    if (product && !(row.price != null && row.price > 0)) tariffPriced.push(product.ref);
    offrePrixLineItems.push({
      id: crypto.randomUUID(),
      ref: product ? product.ref : row.ref,
      qty,
      price,
    });
  });
  offrePrixLineItems = offrePrixLineItems.filter((line) => !isOffrePrixLineEmpty(line));
  renderOffrePrixLines();
  if (offrePrixStatus) {
    const matched = parsedRows.length - unmatched.length;
    const parts = [`${matched} référence(s) importée(s) sur ${parsedRows.length}.`];
    if (unmatched.length) {
      const preview = unmatched.slice(0, 5).join(", ");
      parts.push(`Introuvable(s) dans le tarif : ${preview}${unmatched.length > 5 ? "…" : ""} (vérifiez la ligne avant d'envoyer).`);
    }
    if (tariffPriced.length) {
      parts.push(`${tariffPriced.length} ligne(s) sans prix dans le fichier : prix du tarif appliqué (${tariffPriced.slice(0, 5).join(", ")}${tariffPriced.length > 5 ? "…" : ""}).`);
    }
    offrePrixStatus.textContent = parts.join(" ");
  }
}

async function handleOffrePrixImportFile(file) {
  if (!file || offrePrixImporting) return;
  offrePrixImporting = true;
  if (offrePrixStatus) offrePrixStatus.textContent = "Lecture du fichier...";
  if (offrePrixDropzone) offrePrixDropzone.classList.add("is-dragover");
  try {
    const name = file.name.toLowerCase();
    let matrix = [];
    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = fixSheetDimensions(workbook.Sheets[workbook.SheetNames[0]]);
      matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" });
    } else {
      const text = await file.text();
      matrix = text
        .replace(/^﻿/, "")
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .map(splitOffrePrixTextRow);
    }
    const parsedRows = parseOffrePrixImportMatrix(matrix);
    if (!parsedRows.length) {
      if (offrePrixStatus) offrePrixStatus.textContent = "Aucune référence exploitable trouvée dans ce fichier.";
      return;
    }
    applyOffrePrixImportRows(parsedRows);
  } catch (error) {
    if (offrePrixStatus) offrePrixStatus.textContent = error.message || "Import impossible. Vérifiez le fichier puis réessayez.";
  } finally {
    offrePrixImporting = false;
    if (offrePrixDropzone) offrePrixDropzone.classList.remove("is-dragover");
  }
}

// Export Excel mis en forme (07/10/2026) : remplace l'ancien CSV.
let excelJsLoadPromise = null;
function loadExcelJs() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  if (!excelJsLoadPromise) {
    excelJsLoadPromise = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "assets/vendor/exceljs.min.js";
      tag.onload = () => resolve(window.ExcelJS);
      tag.onerror = () => { excelJsLoadPromise = null; reject(new Error("Module Excel indisponible. Vérifiez la connexion puis réessayez.")); };
      document.head.appendChild(tag);
    });
  }
  return excelJsLoadPromise;
}

async function exportOffrePrixExcel() {
  const rows = getOffrePrixRows();
  const client = getOffrePrixEffectiveClient();
  if (!rows.length) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Aucune ligne dans l'offre.";
    return;
  }
  if (offrePrixExportCsv) offrePrixExportCsv.disabled = true;
  if (offrePrixStatus) offrePrixStatus.textContent = "Création du fichier Excel...";
  try {
    const ExcelJS = await loadExcelJs();
    const red = "FFE30613";
    const dark = "FF171717";
    const grey = "FF5F6B7A";
    const euro = '#,##0.00 "€"';
    const thin = { style: "thin", color: { argb: "FFE5E7EB" } };
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Schuller Eh'Klar France";
    const sheet = workbook.addWorksheet("Offre de prix", {
      pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0, footer: 0 } },
      views: [{ showGridLines: false }],
    });
    sheet.columns = [{ width: 15 }, { width: 52 }, { width: 10 }, { width: 16 }, { width: 18 }];

    try {
      const logo = await fetch("assets/schuller-logo.png").then((response) => response.arrayBuffer());
      const imageId = workbook.addImage({ buffer: logo, extension: "png" });
      sheet.addImage(imageId, { tl: { col: 0.15, row: 0.3 }, ext: { width: 90, height: 65 } });
    } catch (error) {}

    sheet.getRow(1).height = 26;
    sheet.mergeCells("B1:E1");
    sheet.getCell("B1").value = "Offre de prix";
    sheet.getCell("B1").font = { bold: true, size: 20, color: { argb: dark } };
    sheet.mergeCells("B2:E2");
    sheet.getCell("B2").value = "Schuller Eh'Klar France · 4 rue Jean Marie Lehn, 67560 Rosheim · france@schuller.eu";
    sheet.getCell("B2").font = { size: 10, color: { argb: grey } };
    sheet.getRow(3).height = 18;
    for (let col = 1; col <= 5; col += 1) sheet.getCell(4, col).border = { bottom: { style: "medium", color: { argb: red } } };

    const validUntil = String(offrePrixValidUntil?.value || "");
    const validLabel = /^\d{4}-\d{2}-\d{2}$/.test(validUntil) ? validUntil.split("-").reverse().join("/") : "-";
    const address = formatAdminPrenetClientAddress(client || {}) || "";
    const infoRows = [
      [client?.isProspect ? "Prospect" : "Client", client?.name || "-", "Date", new Date().toLocaleDateString("fr-FR")],
      [client?.isProspect ? "Type" : "Code client", client?.isProspect ? "Prospect hors base clients" : (client?.code || "-"), "Valable jusqu'au", validLabel],
      ["Adresse", address || "-", "Références", rows.length],
    ];
    infoRows.forEach((info, index) => {
      const rowNumber = 6 + index;
      sheet.getCell(rowNumber, 1).value = info[0];
      sheet.getCell(rowNumber, 2).value = info[1];
      sheet.getCell(rowNumber, 4).value = info[2];
      sheet.getCell(rowNumber, 5).value = info[3];
      [1, 4].forEach((col) => { sheet.getCell(rowNumber, col).font = { bold: true, size: 9, color: { argb: red } }; });
      sheet.getCell(rowNumber, 2).font = { bold: index === 0, size: index === 0 ? 13 : 10 };
      sheet.getCell(rowNumber, 5).font = { bold: true, size: 10 };
      sheet.getCell(rowNumber, 5).alignment = { horizontal: "right" };
      sheet.getCell(rowNumber, 2).alignment = { wrapText: true, vertical: "top" };
    });

    const headerRowNumber = 10;
    const header = sheet.getRow(headerRowNumber);
    header.values = ["Référence", "Désignation", "Qté", "Prix net HT", "Montant HT"];
    header.height = 22;
    header.eachCell((cell, col) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: dark } };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      cell.alignment = { vertical: "middle", horizontal: col >= 3 ? "right" : "left" };
    });

    rows.forEach((row, index) => {
      const rowNumber = headerRowNumber + 1 + index;
      const quantity = Number(row.quantity) || 0;
      const price = Number(row.price) || 0;
      const line = sheet.getRow(rowNumber);
      line.values = [String(row.ref || ""), row.designation || "", quantity, price, { formula: `C${rowNumber}*D${rowNumber}`, result: Math.round(quantity * price * 100) / 100 }];
      line.height = 18;
      line.eachCell({ includeEmpty: true }, (cell, col) => {
        cell.border = { bottom: thin };
        cell.alignment = { vertical: "middle", horizontal: col >= 3 ? "right" : "left", wrapText: col === 2 };
        if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F7F8" } };
      });
      line.getCell(1).font = { bold: true };
      line.getCell(3).font = { bold: true };
      line.getCell(4).numFmt = euro;
      line.getCell(5).numFmt = euro;
      line.getCell(4).font = { bold: true, color: { argb: "FFB8000D" } };
      line.getCell(5).font = { bold: true, color: { argb: "FFB8000D" } };
    });

    const lastDataRow = headerRowNumber + rows.length;
    const totalRowNumber = lastDataRow + 1;
    const total = rows.reduce((sum, row) => sum + (Number(row.quantity) || 0) * (Number(row.price) || 0), 0);
    sheet.mergeCells(totalRowNumber, 1, totalRowNumber, 4);
    sheet.getCell(totalRowNumber, 1).value = "Total net HT";
    sheet.getCell(totalRowNumber, 1).alignment = { horizontal: "right", vertical: "middle" };
    sheet.getCell(totalRowNumber, 1).font = { bold: true, size: 11 };
    sheet.getCell(totalRowNumber, 5).value = { formula: `SUM(E${headerRowNumber + 1}:E${lastDataRow})`, result: Math.round(total * 100) / 100 };
    sheet.getCell(totalRowNumber, 5).numFmt = euro;
    sheet.getCell(totalRowNumber, 5).font = { bold: true, size: 12, color: { argb: red } };
    sheet.getCell(totalRowNumber, 5).alignment = { horizontal: "right", vertical: "middle" };
    sheet.getRow(totalRowNumber).height = 24;
    for (let col = 1; col <= 5; col += 1) sheet.getCell(totalRowNumber, col).border = { top: { style: "medium", color: { argb: dark } } };

    const noteRow = totalRowNumber + 2;
    sheet.mergeCells(noteRow, 1, noteRow, 5);
    sheet.getCell(noteRow, 1).value = "Prix nets HT, hors frais de transport éventuels.";
    sheet.getCell(noteRow, 1).font = { italic: true, size: 9, color: { argb: grey } };

    sheet.views = [{ state: "frozen", ySplit: headerRowNumber, showGridLines: false }];
    sheet.pageSetup.printTitlesRow = `${headerRowNumber}:${headerRowNumber}`;
    sheet.pageSetup.printArea = `A1:E${noteRow}`;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const safeName = String(client?.name || "client").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Offre de prix - ${safeName} - ${todayInputDate()}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    if (offrePrixStatus) offrePrixStatus.textContent = "Fichier Excel téléchargé.";
  } catch (error) {
    if (offrePrixStatus) offrePrixStatus.textContent = error.message || "Export Excel impossible.";
  } finally {
    if (offrePrixExportCsv) offrePrixExportCsv.disabled = false;
  }
}

function previewBase64File(base64, mimeType, targetWindow) {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = binary.charCodeAt(index);
  const blob = new Blob([bytes], { type: mimeType || "application/pdf" });
  const url = URL.createObjectURL(blob);
  if (targetWindow && !targetWindow.closed) targetWindow.location.replace(url);
  else window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function renderPdfPreviewWindow(targetWindow, state, message = "") {
  if (!targetWindow || targetWindow.closed) return;
  const isError = state === "error";
  targetWindow.document.title = isError ? "Aperçu PDF indisponible" : "Préparation de l’aperçu PDF";
  targetWindow.document.body.innerHTML = `
    <main style="min-height:100vh;display:grid;place-items:center;margin:0;background:#f4f5f7;font-family:Arial,sans-serif;color:#1f2329">
      <section style="width:min(460px,calc(100% - 40px));padding:32px;border-radius:18px;background:#fff;box-shadow:0 18px 55px rgba(24,29,39,.14);text-align:center">
        <div style="width:48px;height:48px;margin:0 auto 18px;border-radius:50%;display:grid;place-items:center;background:${isError ? "#fff1f2" : "#e30613"};color:${isError ? "#e30613" : "#fff"};font-size:24px;font-weight:900">${isError ? "!" : "…"}</div>
        <h1 style="margin:0 0 10px;font-size:22px">${isError ? "Aperçu indisponible" : "Création de l’offre de prix"}</h1>
        <p style="margin:0;color:#626975;line-height:1.55">${escapeHtml(message || (isError ? "Fermez cet onglet puis réessayez." : "Le PDF est en cours de préparation. Il va s’afficher automatiquement."))}</p>
      </section>
    </main>`;
}

function previewPdfBlob(blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function getDefaultOffrePrixValidityDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function resetOffrePrixValidityDate() {
  if (!offrePrixValidUntil) return;
  offrePrixValidUntil.min = todayInputDate();
  offrePrixValidUntil.value = getDefaultOffrePrixValidityDate();
}

function getOffrePrixValidityDate() {
  const value = String(offrePrixValidUntil?.value || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < todayInputDate()) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Choisissez une date de validité égale ou postérieure à aujourd'hui.";
    offrePrixValidUntil?.focus();
    return "";
  }
  return value;
}

// Aperçu instantané (05/10/2026) : la mise en page est construite directement dans
// le navigateur, identique au PDF envoyé par e-mail. Plus d'attente du serveur Google.
function buildOffrePrixPreviewHtml(client, rows, validUntil) {
  const money = (value) => escapeHtml(formatter.format(Number(value) || 0));
  const total = rows.reduce((sum, row) => sum + (Number(row.price) || 0) * (Number(row.quantity) || 0), 0);
  const today = new Date().toLocaleDateString("fr-FR");
  const validLabel = new Date(`${validUntil}T12:00:00`).toLocaleDateString("fr-FR");
  const address = String(client.address || "Adresse non renseignée").trim();
  const match = address.match(/^(.*?)(?:\s*[-–—,]\s*|\s+)(\d{5}\s+.+)$/);
  const addressHtml = match ? `${escapeHtml(match[1])}<br>${escapeHtml(match[2])}` : escapeHtml(address);
  const logoUrl = new URL("assets/schuller-logo.png", window.location.href).href;
  const title = `Offre de prix - ${client.name || ""}`;
  const pdfLibUrl = new URL("assets/vendor/html2pdf.bundle.min.js", window.location.href).href;
  const pdfFileName = `Offre de prix - ${String(client.name || "client").replace(/[\\/:*?"<>|]+/g, " ").trim()}.pdf`;
  const tableRows = rows.map((row) => `<tr><td class="ref">${escapeHtml(row.ref)}</td><td>${escapeHtml(row.designation || "-")}</td><td class="num">${escapeHtml(String(row.quantity || "-"))}</td><td class="price">${money(row.price)}</td><td class="price">${money((Number(row.price) || 0) * (Number(row.quantity) || 0))}</td></tr>`).join("");
  return `<!doctype html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#f5f6f8;color:#171717;font-family:Arial,Helvetica,sans-serif;font-size:12px}
.bar{position:sticky;top:0;display:flex;justify-content:center;gap:10px;padding:12px;background:#171717}.bar button{border:0;border-radius:999px;padding:10px 18px;font-weight:800;cursor:pointer;background:#e30613;color:#fff;font-size:14px}.bar button.ghost{background:#fff;color:#171717}
.page{max-width:210mm;margin:20px auto;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:26px}
.top{display:flex;align-items:flex-start;justify-content:space-between;border-bottom:3px solid #e30613;padding-bottom:18px;margin-bottom:22px}
.brand{display:flex;gap:14px;align-items:center}.brand img{width:108px;height:auto}.brand h1{margin:0;font-size:24px;line-height:1.05}.brand p{margin:6px 0 0;color:#5f6b7a;line-height:1.45}
.date{text-align:right;color:#5f6b7a}.date strong{display:block;color:#171717;font-size:16px;margin-top:5px}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:22px}.card{border:1px solid #e5e7eb;border-radius:14px;background:#fafafa;padding:16px}
.label{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#e30613;font-weight:800;margin-bottom:8px}.card h2{font-size:18px;margin:0 0 6px}.card p{margin:0;color:#4b5563;line-height:1.55}
.summary{display:flex;gap:10px;margin-bottom:16px}.pill{border-radius:999px;background:#fee2e2;color:#b8000d;font-weight:800;padding:8px 12px}.pill.dark{background:#171717;color:#fff}
table{width:100%;border-collapse:separate;border-spacing:0;overflow:hidden;border:1px solid #e5e7eb;border-radius:14px}thead th{background:#171717;color:#fff;text-transform:uppercase;letter-spacing:.06em;font-size:10px;text-align:left;padding:12px}
thead th.price,thead th.num{color:#fff;text-align:right}
tbody td{border-top:1px solid #e5e7eb;padding:12px;vertical-align:middle}tbody tr:nth-child(even){background:#fafafa}.ref{font-weight:800;width:100px}.num{text-align:right;font-weight:800;width:80px}.price{text-align:right;font-weight:900;color:#b8000d;width:110px;white-space:nowrap}
tr.total-row td{border-top:2px solid #171717;padding:12px;font-weight:900;background:#fff}tr.total-row{page-break-inside:avoid}.tfoot-label{text-align:right}.tfoot-total{text-align:right;color:#e30613;font-size:15px;white-space:nowrap}
.footer{margin-top:22px;color:#6b7280;font-size:10px;line-height:1.5;border-top:1px solid #e5e7eb;padding-top:12px}
@media print{body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.bar{display:none}.page{margin:0;border:0;border-radius:0;padding:12mm 10mm;max-width:none;box-decoration-break:clone;-webkit-box-decoration-break:clone}}
body.exporting .bar{display:none}body.exporting{background:#fff}body.exporting .page{width:190mm;max-width:none;margin:0;border:0;border-radius:0;padding:0}
@media(max-width:640px){.cards{grid-template-columns:1fr}.top{flex-direction:column;gap:12px}.date{text-align:left}.page{padding:16px;margin:10px}}
</style></head><body>
<div class="bar"><button type="button" id="pdfBtn" onclick="savePdf(this)">Télécharger le PDF</button><button type="button" class="ghost" onclick="window.print()">Imprimer</button><button type="button" class="ghost" onclick="window.close()">Fermer</button></div>
<div class="page"><div class="top"><div class="brand"><img src="${escapeHtml(logoUrl)}" alt="Schuller Eh'Klar"><div><h1>Offre de prix</h1><p>Schuller Eh'Klar France<br>4 rue Jean Marie Lehn, 67560 Rosheim<br>france@schuller.eu</p></div></div><div class="date">Document généré le<strong>${escapeHtml(today)}</strong></div></div>
<div class="cards"><div class="card"><div class="label">${client.isProspect ? "Prospect" : "Client"}</div><h2>${escapeHtml(client.name || "-")}</h2><p>${client.isProspect ? "Prospect hors base clients" : `Code client : ${escapeHtml(client.code || "-")}`}<br>${addressHtml}</p></div>
<div class="card"><div class="label">Offre</div><h2>${rows.length} référence${rows.length > 1 ? "s" : ""}</h2><p>Total net HT : <strong>${money(total)}</strong><br><strong>Offre valable jusqu'au ${escapeHtml(validLabel)}.</strong></p></div></div>
<div class="summary"><span class="pill dark">Schuller Eh'Klar</span><span class="pill">Offre de prix personnalisée</span></div>
<table><thead><tr><th>Référence</th><th>Désignation</th><th class="num">Qté</th><th class="price">Prix net HT</th><th class="price">Montant HT</th></tr></thead><tbody>${tableRows}
<tr class="total-row"><td colspan="4" class="tfoot-label">Total net HT</td><td class="tfoot-total">${money(total)}</td></tr></tbody></table>
<div class="footer">Offre de prix générée automatiquement par l'outil commercial Schuller Eh'Klar. Prix nets HT, hors frais de transport éventuels. Merci de ne pas répondre directement à l'adresse d'envoi automatique.</div>
</div>
<script>
var PDF_LIB_URL = ${JSON.stringify(pdfLibUrl)};
function loadPdfLib() {
  if (window.html2pdf) return Promise.resolve();
  return new Promise(function (resolve, reject) {
    var tag = document.createElement("script");
    tag.src = PDF_LIB_URL; tag.onload = resolve; tag.onerror = reject;
    document.head.appendChild(tag);
  });
}
loadPdfLib().catch(function () {});
// PDF fabrique directement (05/10/2026) : aucun en-tete ni pied de page du navigateur
// (titre de l'onglet, adresse du site, date et heure).
function savePdf(btn) {
  var label = btn.textContent;
  btn.disabled = true; btn.textContent = "Création du PDF…";
  loadPdfLib().then(function () {
  document.body.classList.add("exporting");
  window.scrollTo(0, 0);
  return html2pdf().set({
    margin: [12, 10, 12, 10],
    filename: ${JSON.stringify(pdfFileName)},
    image: { type: "jpeg", quality: 0.96 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    pagebreak: { mode: ["css", "legacy"], avoid: ["tr", ".top", ".cards", ".footer"] }
  }).from(document.querySelector(".page")).save().then(function () {
    document.body.classList.remove("exporting"); btn.disabled = false; btn.textContent = label;
  });
  }).catch(function () {
    document.body.classList.remove("exporting"); btn.disabled = false; btn.textContent = label; window.print();
  });
}
</script>
</body></html>`;
}

function previewOffrePrix() {
  const rows = getOffrePrixRows();
  const effectiveClient = getOffrePrixEffectiveClient();
  if (!effectiveClient) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Sélectionnez un client ou saisissez un nom de prospect.";
    return;
  }
  if (!rows.length) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Aucune ligne dans l'offre.";
    return;
  }
  const validUntil = getOffrePrixValidityDate();
  if (!validUntil) return;
  const html = buildOffrePrixPreviewHtml({
    name: effectiveClient.name || "",
    code: effectiveClient.code || "",
    address: formatAdminPrenetClientAddress(effectiveClient),
    isProspect: Boolean(effectiveClient.isProspect),
  }, rows, validUntil);
  const previewWindow = window.open("", "_blank");
  if (!previewWindow) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Le navigateur a bloqué l'ouverture de l'aperçu. Autorisez les fenêtres pour ce site.";
    return;
  }
  previewWindow.document.open();
  previewWindow.document.write(html);
  previewWindow.document.close();
  if (offrePrixStatus) offrePrixStatus.textContent = "Aperçu ouvert.";
}

function parseOffrePrixRecipients(raw) {
  return [...new Set(String(raw || "").split(/[,;]+/).map((item) => item.trim().toLowerCase()).filter(Boolean))];
}

function newOffrePrixId() {
  try { return crypto.randomUUID(); } catch (error) { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`; }
}

function cancelOffrePrixEdit(resetStatus = true) {
  editingOfferId = null;
  offrePrixIdGenerated = false;
  if (offrePrixSend) offrePrixSend.textContent = "Envoyer l'offre";
  if (offrePrixCancelEdit) offrePrixCancelEdit.classList.add("is-hidden");
  if (resetStatus && offrePrixStatus) offrePrixStatus.textContent = "";
}

function loadPriceOfferIntoForm(id) {
  const offer = priceOffers.find((item) => item.id === id);
  if (!offer) return;
  offrePrixCustomerMode = offer.clientCode === "PROSPECT" || offer.sector === "Prospect" ? "prospect" : "client";
  renderOffrePrixCustomerMode();
  editingOfferId = offer.id;
  offrePrixIdGenerated = false;
  selectedOffrePrixClient = {
    name: offer.clientName || "",
    code: offer.clientCode || "",
    sector: offer.sector || "",
    billingAddress: offer.address || "",
    address: offer.address || "",
    isProspect: offrePrixCustomerMode === "prospect",
  };
  if (selectedOffrePrixClient.isProspect) {
    if (offrePrixProspectCompany) offrePrixProspectCompany.value = selectedOffrePrixClient.name;
    if (offrePrixProspectAddress) offrePrixProspectAddress.value = selectedOffrePrixClient.billingAddress;
    if (offrePrixProspectEmail) offrePrixProspectEmail.value = offer.recipient || "";
  }
  if (offrePrixClientSearch) offrePrixClientSearch.value = selectedOffrePrixClient.name;
  offrePrixClientSuggestions?.classList.remove("is-open");
  if (offrePrixSelectedClient) {
    offrePrixSelectedClient.innerHTML = `
      <button class="selected-client-clear" type="button" data-role="offre-prix-clear-client" aria-label="D&eacute;selectionner le client">&times; D&eacute;selectionner</button>
      <strong>${escapeHtml(selectedOffrePrixClient.name)}</strong>
      <span>${escapeHtml(selectedOffrePrixClient.code)}</span>
      <span>${escapeHtml(selectedOffrePrixClient.billingAddress)}</span>
      <span>${escapeHtml(selectedOffrePrixClient.sector)}</span>
    `;
  }
  offrePrixLineItems = (offer.lines || []).map((line) => ({
    id: crypto.randomUUID(),
    ref: line.ref || "",
    designation: line.designation || "",
    qty: line.quantity ?? line.qty ?? 1,
    price: Number(line.price) || 0,
  }));
  renderOffrePrixLines();
  if (offrePrixEmail) offrePrixEmail.value = offer.recipient || "";
  if (offrePrixMessage) offrePrixMessage.value = offer.message || "";
  offrePrixAutoEmail = "";
  if (offrePrixValidUntil) offrePrixValidUntil.value = offer.validUntil || getDefaultOffrePrixValidityDate();
  if (offrePrixSend) offrePrixSend.textContent = offer.status === "draft" ? "Envoyer l'offre" : "Mettre à jour et renvoyer";
  if (offrePrixCancelEdit) offrePrixCancelEdit.classList.remove("is-hidden");
  if (offrePrixStatus) {
    const refDate = new Date(offer.updatedAt || offer.createdAt || Date.now()).toLocaleDateString("fr-FR");
    offrePrixStatus.textContent = offer.status === "draft"
      ? `Brouillon enregistré le ${refDate} - non envoyé. Modifiez-le puis envoyez-le, ou enregistrez à nouveau.`
      : `Modification de l'offre envoyée à ${offer.recipient || "-"} le ${refDate}. L'envoi mettra à jour cette entrée dans l'historique.`;
  }
  document.querySelector("#offrePrixClientSearch")?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function saveOffrePrixDraft() {
  const rows = getOffrePrixRows();
  const effectiveClient = getOffrePrixEffectiveClient();
  if (!effectiveClient) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Sélectionnez un client ou saisissez un nom de prospect.";
    return;
  }
  if (!rows.length) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Aucune ligne dans l'offre.";
    return;
  }
  const validUntil = getOffrePrixValidityDate();
  if (!validUntil) return;
  if (offrePrixSaveDraft) offrePrixSaveDraft.disabled = true;
  if (offrePrixStatus) offrePrixStatus.textContent = "Enregistrement...";
  try {
    const payload = {
      action: "saveOffrePrixDraft",
      client: JSON.stringify({
        name: effectiveClient.name || "",
        code: effectiveClient.code || "",
        sector: effectiveClient.sector || "",
        address: formatAdminPrenetClientAddress(effectiveClient),
        type: effectiveClient.isProspect ? "prospect" : "client",
        contact: effectiveClient.contact || "",
        phone: effectiveClient.phone || "",
        email: effectiveClient.email || "",
      }),
      rows: JSON.stringify(rows),
      validUntil,
    };
    if (offrePrixEmail?.value?.trim()) payload.recipient = offrePrixEmail.value;
    if (offrePrixMessage?.value?.trim()) payload.message = offrePrixMessage.value.trim();
    // Identifiant fixe des le premier clic : un nouvel essai (ou l'envoi qui suit) met a jour
    // la meme offre au lieu de creer un doublon, meme si la premiere reponse s'est perdue.
    if (!editingOfferId) { editingOfferId = newOffrePrixId(); offrePrixIdGenerated = true; }
    payload.offerId = editingOfferId;
    const result = await postService(payload);
    if (result.ok) {
      editingOfferId = result.offerId || editingOfferId;
      if (offrePrixCancelEdit) offrePrixCancelEdit.classList.remove("is-hidden");
      loadPriceOffers();
    }
    if (offrePrixStatus) offrePrixStatus.textContent = result.message || "Offre enregistrée.";
  } catch (error) {
    if (offrePrixStatus) offrePrixStatus.textContent = error.message || "Enregistrement impossible.";
  } finally {
    if (offrePrixSaveDraft) offrePrixSaveDraft.disabled = false;
  }
}

async function sendOffrePrixEmail() {
  const rows = getOffrePrixRows();
  const recipients = parseOffrePrixRecipients(offrePrixEmail?.value);
  const effectiveClient = getOffrePrixEffectiveClient();
  if (!effectiveClient) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Sélectionnez un client ou saisissez un nom de prospect.";
    return;
  }
  if (!rows.length) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Aucune ligne dans l'offre.";
    return;
  }
  const validUntil = getOffrePrixValidityDate();
  if (!validUntil) return;
  if (!recipients.length || recipients.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    if (offrePrixStatus) offrePrixStatus.textContent = "Adresse e-mail invalide.";
    offrePrixEmail?.focus();
    return;
  }
  if (offrePrixSend) offrePrixSend.disabled = true;
  if (offrePrixStatus) offrePrixStatus.textContent = editingOfferId ? "Mise à jour de l'offre en cours..." : "Envoi de l'offre en cours...";
  const slowSendNotice = window.setTimeout(() => {
    if (offrePrixStatus) offrePrixStatus.textContent = "Création du PDF et envoi en cours… Ne recliquez pas sur le bouton.";
  }, 6000);
  try {
    const payload = {
      action: "sendOffrePrix",
      recipient: recipients.join(", "),
      client: JSON.stringify({
        name: effectiveClient.name || "",
        code: effectiveClient.code || "",
        sector: effectiveClient.sector || "",
        address: formatAdminPrenetClientAddress(effectiveClient),
        type: effectiveClient.isProspect ? "prospect" : "client",
        contact: effectiveClient.contact || "",
        phone: effectiveClient.phone || "",
        email: effectiveClient.email || "",
      }),
      rows: JSON.stringify(rows),
      validUntil,
    };
    if (offrePrixMessage?.value?.trim()) payload.message = offrePrixMessage.value.trim();
    if (!editingOfferId) { editingOfferId = newOffrePrixId(); offrePrixIdGenerated = true; }
    payload.offerId = editingOfferId;
    const result = await postService(payload);
    if (offrePrixStatus) offrePrixStatus.textContent = result.message || "Offre envoyée.";
    if (result.ok) {
      offrePrixLineItems = [];
      renderOffrePrixLines();
      clearOffrePrixClient();
      if (offrePrixEmail) offrePrixEmail.value = "";
      if (offrePrixMessage) offrePrixMessage.value = "";
      resetOffrePrixValidityDate();
      cancelOffrePrixEdit(false);
      loadPriceOffers();
    }
  } catch (error) {
    if (offrePrixStatus) offrePrixStatus.textContent = error.message || "Envoi impossible.";
  } finally {
    window.clearTimeout(slowSendNotice);
    if (offrePrixSend) offrePrixSend.disabled = false;
  }
}

async function loadPriceOffers() {
  if (offrePrixHistoryList) offrePrixHistoryList.innerHTML = `<p class="admin-prenet-status">Chargement...</p>`;
  try {
    let result;
    try {
      result = await postService({ action: "getPriceOffers" });
    } catch (firebaseError) {
      if (offrePrixHistoryList) offrePrixHistoryList.innerHTML = `<p class="admin-prenet-status">Le relais est lent, chargement direct de l'historique...</p>`;
      result = await executePostService({ action: "getPriceOffers", __forceAppsScript: true, timeoutMs: 120000 });
    }
    priceOffers = Array.isArray(result.offers) ? result.offers : [];
    priceOffersLoaded = true;
    renderOffrePrixSectorFilter();
    renderPriceOffersHistory();
  } catch (error) {
    if (offrePrixHistoryList) offrePrixHistoryList.innerHTML = `<p class="admin-prenet-status">${escapeHtml(error.message || "Chargement impossible.")}</p>`;
  }
}

function renderOffrePrixSectorFilter() {
  if (!offrePrixHistorySectorFilter) return;
  const current = offrePrixHistorySectorFilter.value || "all";
  const sectors = [...new Set(priceOffers.map((offer) => offer.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  offrePrixHistorySectorFilter.innerHTML = `<option value="all">Tous secteurs</option>` +
    sectors.map((sector) => `<option value="${escapeHtml(sector)}">${escapeHtml(sector)}</option>`).join("");
  offrePrixHistorySectorFilter.value = sectors.includes(current) ? current : "all";
}

function renderPriceOffersHistory() {
  if (!offrePrixHistoryList) return;
  const query = normalize(offrePrixHistorySearch?.value || "");
  const sectorFilter = offrePrixHistorySectorFilter?.value || "all";
  const rows = priceOffers.filter((offer) => {
    if (sectorFilter !== "all" && (offer.sector || "") !== sectorFilter) return false;
    if (!query) return true;
    return normalize([offer.clientName, offer.clientCode, offer.sector, offer.recipient, offer.userName].join(" ")).includes(query);
  });
  if (!rows.length) {
    offrePrixHistoryList.innerHTML = `<p class="admin-prenet-status">Aucune offre de prix trouvée.</p>`;
    return;
  }
  offrePrixHistoryList.innerHTML = rows.map((offer) => {
    const isDraft = offer.status === "draft";
    const statusPill = isDraft
      ? `<span class="quote-status-pill is-pending">Brouillon</span>`
      : `<span class="quote-status-pill is-accepted">${escapeHtml(offer.sector || "Secteur -")}</span>`;
    const footerLine = isDraft
      ? `Enregistrée par ${escapeHtml(offer.userName || "-")} le ${escapeHtml(new Date(offer.updatedAt || offer.createdAt || Date.now()).toLocaleDateString("fr-FR"))} - non envoyée`
      : `Envoyée à ${escapeHtml(offer.recipient || "-")} le ${escapeHtml(new Date(offer.createdAt || Date.now()).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }))} par ${escapeHtml(offer.userName || "-")}`;
    return `
    <article class="quote-history-item" data-load-price-offer="${escapeHtml(offer.id)}" title="Cliquer pour visualiser, modifier et renvoyer cette offre">
      <div class="quote-history-main">
        ${statusPill}
        <strong>${escapeHtml(offer.clientName || "Client")}</strong>
        <small>${escapeHtml(offer.clientCode || "")} - ${(offer.lines || []).length} ligne(s) - Total net HT ${formatter.format(Number(offer.totalHt) || 0)}</small>
        <small>Valable jusqu'au ${escapeHtml(offer.validUntil ? new Date(`${offer.validUntil}T12:00:00`).toLocaleDateString("fr-FR") : "non renseigné")}</small>
        <p>${footerLine}</p>
      </div>
      <button class="icon-button" type="button" data-delete-price-offer="${escapeHtml(offer.id)}" aria-label="Supprimer">&times;</button>
    </article>
  `;
  }).join("");
}

async function deletePriceOfferRecord(id) {
  if (!id || !confirm("Supprimer cette offre de prix de l'historique ?")) return;
  try {
    await postService({ action: "deletePriceOffer", id });
    priceOffers = priceOffers.filter((offer) => offer.id !== id);
    renderOffrePrixSectorFilter();
    renderPriceOffersHistory();
  } catch (error) {
    alert(error.message || "Suppression impossible.");
  }
}

async function exportPriceOffersToExcel() {
  if (offrePrixHistoryExport) offrePrixHistoryExport.disabled = true;
  try {
    const result = await postService({ action: "exportPriceOffers" });
    if (!result.data) throw new Error("Export indisponible.");
    downloadBase64File(result.data, result.mimeType || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", result.fileName || "historique-offres-de-prix.xlsx");
  } catch (error) {
    alert(error.message || "Export impossible.");
  } finally {
    if (offrePrixHistoryExport) offrePrixHistoryExport.disabled = false;
  }
}

function addQuoteLineItem() {
  quoteLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, comment: "" });
  renderQuoteLines();
}

function isQuoteLineEmpty(line) {
  return !String(line?.ref || "").trim() && !String(line?.comment || "").trim();
}

function ensureQuoteTrailingBlankLine() {
  if (!quoteLineItems.length) {
    quoteLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, comment: "" });
    return;
  }
  while (quoteLineItems.length > 1 && isQuoteLineEmpty(quoteLineItems[quoteLineItems.length - 1]) && isQuoteLineEmpty(quoteLineItems[quoteLineItems.length - 2])) {
    quoteLineItems.pop();
  }
  const lastLine = quoteLineItems[quoteLineItems.length - 1];
  if (String(lastLine.ref || "").trim()) {
    quoteLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, comment: "" });
  }
}

function removeQuoteLineItem(id) {
  quoteLineItems = quoteLineItems.filter((line) => line.id !== id);
  if (!quoteLineItems.length) addQuoteLineItem();
  else renderQuoteLines();
}

function updateQuoteLine(id, field, value) {
  const line = quoteLineItems.find((item) => item.id === id);
  if (!line) return;
  line[field] = value;
}

function applyQuoteReference(id, value) {
  const line = quoteLineItems.find((item) => item.id === id);
  if (!line) return;
  const product = findProduct(value);
  line.ref = product ? product.ref : value;
  if (product) {
    line.qty = defaultQuantityForProduct(product);
    recordActivity("Référence devis consultée", `${product.ref} - ${product.name} - UDV ${product.udv || 1}`);
  }
  renderQuoteLines();
}

function renderQuoteLines() {
  ensureQuoteTrailingBlankLine();
  quoteLines.innerHTML = quoteLineItems.map((line, index) => `
    <tr data-quote-line="${escapeHtml(line.id)}">
      ${(() => {
        const product = findProduct(line.ref);
        return `
          <td class="quote-ref-cell"><input type="text" value="${escapeHtml(line.ref)}" list="productRefs" placeholder="Référence ${index + 1}" data-quote-field="ref" /></td>
          <td class="quote-name-cell ${product ? "" : "empty-product"}">${product ? escapeHtml(product.name) : "Saisir une référence"}</td>
          <td class="quote-udv-cell">${product ? escapeHtml(product.udv || "-") : "-"}</td>
        `;
      })()}
      <td class="quote-qty-cell"><input type="text" inputmode="numeric" pattern="[0-9]*" value="${escapeHtml(line.qty)}" data-quote-field="qty" aria-label="Quantité" /></td>
      <td><input type="text" value="${escapeHtml(line.comment || "")}" placeholder="Option, couleur, précision..." data-quote-field="comment" /></td>
      <td><button class="icon-button" type="button" data-remove-quote-line="${escapeHtml(line.id)}" aria-label="Supprimer la ligne">&times;</button></td>
    </tr>
  `).join("");
}

function sampleHistoryKey(userId = currentUser?.id || "default") {
  return `${sampleHistoryStorageKey}:${userId || "default"}`;
}

function getSampleHistory(userId = currentUser?.id || "default") {
  try {
    const items = JSON.parse(localStorage.getItem(sampleHistoryKey(userId)) || "[]");
    return Array.isArray(items) ? items : [];
  } catch (error) {
    localStorage.removeItem(sampleHistoryKey(userId));
    return [];
  }
}

function saveSampleHistory(items, userId = currentUser?.id || "default") {
  localStorage.setItem(sampleHistoryKey(userId), JSON.stringify((Array.isArray(items) ? items : []).slice(0, 300)));
}

function formatSampleLineLabel(line = {}) {
  return `${line.ref || "-"}${line.qty ? ` x${line.qty}` : ""}${line.designation ? ` - ${line.designation}` : ""}`;
}

function getAllLocalSampleHistory() {
  const rows = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key || !key.startsWith(`${sampleHistoryStorageKey}:`)) continue;
    try {
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(items)) rows.push(...items);
    } catch {
      // Ignore les anciennes valeurs locales illisibles.
    }
  }
  return rows;
}

function addSampleHistoryItem(client, lines, note, status = "sent") {
  if (!currentUser || !client || !Array.isArray(lines) || !lines.length) return;
  const now = new Date();
  const item = {
    id: crypto.randomUUID(),
    date: now.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
    timestamp: now.toISOString(),
    status,
    userId: currentUser.id || "",
    userName: currentUser.name || "",
    sectors: (currentUser.sectors || [currentUser.sector]).filter(Boolean).join(" + "),
    clientCode: client.code || "",
    clientName: client.name || "",
    sector: client.sector || "",
    clientType: client.isProspect ? "prospect" : "client",
    contact: client.contact || "",
    phone: client.phone || "",
    email: client.email || "",
    note: note || "",
    lines: lines.map((line) => ({
      ref: line.ref || "",
      designation: line.designation || "",
      qty: Math.max(1, Number(line.qty) || 1),
      comment: line.comment || "",
    })),
  };
  saveSampleHistory([item, ...getSampleHistory()].slice(0, 300));
  renderSampleHistory();
}

function renderSampleHistory() {
  if (!sampleHistoryList) return;
  const query = normalize(sampleHistorySearch?.value || "");
  const items = getSampleHistory().filter((item) => {
    if (!query) return true;
    return normalize([
      item.date,
      item.clientName,
      item.clientCode,
      item.sector,
      item.clientType,
      item.contact,
      item.phone,
      item.email,
      item.note,
      ...(item.lines || []).flatMap((line) => [line.ref, line.designation, line.qty, line.comment]),
    ].join(" ")).includes(query);
  });

  sampleHistoryList.innerHTML = items.length
    ? items.map((item) => `
      <article class="quote-history-item sample-history-item">
        <div class="quote-history-main">
          <span class="quote-status-pill is-accepted">${escapeHtml(item.status === "training" ? "Formation" : "Envoyée")}</span>
          <strong>${escapeHtml(item.clientName || "Client")}</strong>
          <small>${escapeHtml(item.date || "")} · ${escapeHtml(item.clientCode || "")} · ${escapeHtml(item.sector || "")}</small>
          <p>${escapeHtml((item.lines || []).map(formatSampleLineLabel).join(", ") || "Aucune référence")}</p>
          ${item.note ? `<small class="quote-history-note">${escapeHtml(item.note)}</small>` : ""}
        </div>
      </article>
    `).join("")
    : '<div class="dashboard-empty">Aucune demande d’échantillon enregistrée pour ce compte.</div>';
}

function renderSampleClientSuggestions(query) {
  const cleanQuery = normalize(query.trim());
  sampleClientSuggestions.innerHTML = "";

  if (!cleanQuery) {
    resetSampleRequest();
    sampleClientSuggestions.classList.remove("is-open");
    return;
  }

  const matches = visibleClients
    .filter((client) => normalize([
      client.code,
      client.name,
      client.billingAddress,
      client.billingCity,
      client.billingZip,
      client.deliveryAddress,
      client.deliveryCity,
      client.deliveryZip,
      client.sector,
    ].join(" ")).includes(cleanQuery))
    .slice(0, 10);

  if (!matches.length) {
    sampleClientSuggestions.classList.remove("is-open");
    return;
  }

  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip || client.deliveryZip || "")} ${escapeHtml(client.billingCity || client.deliveryCity || "")} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectSampleClient(client));
    sampleClientSuggestions.appendChild(button);
  });

  sampleClientSuggestions.classList.add("is-open");
}

function selectSampleClient(client) {
  selectedSampleClient = client;
  sampleClientSearch.value = client.name;
  sampleClientSuggestions.classList.remove("is-open");
  sampleStatus.textContent = "Client sélectionné";
  sampleStatus.classList.add("is-ready");
  sampleSelectedClient.innerHTML = `
    <strong>${escapeHtml(client.name)}</strong>
    <span>${escapeHtml(client.code)}</span>
    <span>${escapeHtml(client.billingAddress || client.deliveryAddress || "")}</span>
    <span>${escapeHtml(client.billingZip || client.deliveryZip || "")} ${escapeHtml(client.billingCity || client.deliveryCity || "")}</span>
    <span>${escapeHtml(client.sector)}</span>
  `;
  sampleSendStatus.textContent = "";
  recordActivity("Client échantillon sélectionné", `${client.name} (${client.code}) - ${client.sector}`);
}

// Echantillons perso (19/10/2026) : demande pour le commercial lui-meme,
// livree a son domicile. L'adresse n'est pas memorisee sur l'appareil.
let samplePersonalMode = false;
const samplePersonalFields = ["Name", "Address", "Zip", "City", "Phone"].reduce((map, key) => ({ ...map, [key]: document.querySelector(`#samplePersonal${key}`) }), {});

function buildSamplePersonalClient() {
  const value = (key) => String(samplePersonalFields[key]?.value || "").trim();
  if (!value("Address") || !value("Zip") || !value("City")) return null;
  const name = value("Name") || currentUser?.name || "Commercial";
  return {
    code: "",
    name: `Échantillons perso - ${name}`,
    sector: (currentUser?.sectors || []).join(" + "),
    billingAddress: value("Address"),
    billingZip: value("Zip"),
    billingCity: value("City"),
    phone: value("Phone"),
    personal: true,
  };
}

function refreshSamplePersonalClient() {
  if (!samplePersonalMode) return;
  selectedSampleClient = buildSamplePersonalClient();
  sampleStatus.textContent = selectedSampleClient ? "Échantillons perso" : "Adresse à compléter";
  sampleStatus.classList.toggle("is-ready", Boolean(selectedSampleClient));
  sampleSendStatus.textContent = "";
}

function setSamplePersonalMode(enabled) {
  samplePersonalMode = Boolean(enabled);
  const toggle = document.querySelector("#samplePersonalToggle");
  toggle?.setAttribute("aria-pressed", String(samplePersonalMode));
  toggle?.classList.toggle("is-active", samplePersonalMode);
  if (toggle) toggle.textContent = samplePersonalMode ? "Revenir à une demande client" : "Échantillons perso";
  const hint = document.querySelector("#samplePersonalHint");
  if (hint) hint.textContent = samplePersonalMode ? "Demande pour vous : renseignez l'adresse de livraison à votre domicile." : "Pour vous-même : envoi à votre adresse de domicile.";
  document.querySelector("#samplePersonalForm")?.classList.toggle("is-hidden", !samplePersonalMode);
  document.querySelector("#sampleClientSearchBlock")?.classList.toggle("is-hidden", samplePersonalMode);
  sampleSelectedClient.classList.toggle("is-hidden", samplePersonalMode);
  sampleClientSuggestions.classList.remove("is-open");
  if (samplePersonalMode) {
    if (samplePersonalFields.Name && !samplePersonalFields.Name.value) samplePersonalFields.Name.value = currentUser?.name || "";
    sampleClientSearch.value = "";
    refreshSamplePersonalClient();
    if (!document.body.classList.contains("tablet-mode")) samplePersonalFields.Address?.focus();
  } else {
    resetSampleRequest();
  }
}

function resetSampleRequest() {
  selectedSampleClient = null;
  sampleStatus.textContent = "Client non sélectionné";
  sampleStatus.classList.remove("is-ready");
  sampleSelectedClient.innerHTML = "<span>Aucun client choisi pour le moment.</span>";
  sampleSendStatus.textContent = "";
  sampleSendStatus.className = "tarif-send-status";
}

function addSampleLineItem() {
  sampleLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, comment: "" });
  renderSampleLines();
}

function isSampleLineEmpty(line) {
  return !String(line?.ref || "").trim() && !String(line?.comment || "").trim();
}

function ensureSampleTrailingBlankLine() {
  if (!sampleLineItems.length) {
    sampleLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, comment: "" });
    return;
  }
  while (sampleLineItems.length > 1 && isSampleLineEmpty(sampleLineItems[sampleLineItems.length - 1]) && isSampleLineEmpty(sampleLineItems[sampleLineItems.length - 2])) {
    sampleLineItems.pop();
  }
  const lastLine = sampleLineItems[sampleLineItems.length - 1];
  if (String(lastLine.ref || "").trim()) {
    sampleLineItems.push({ id: crypto.randomUUID(), ref: "", qty: 1, comment: "" });
  }
}

function removeSampleLineItem(id) {
  sampleLineItems = sampleLineItems.filter((line) => line.id !== id);
  if (!sampleLineItems.length) addSampleLineItem();
  else renderSampleLines();
}

function updateSampleLine(id, field, value) {
  const line = sampleLineItems.find((item) => item.id === id);
  if (!line) return;
  line[field] = value;
}

function applySampleReference(id, value) {
  const line = sampleLineItems.find((item) => item.id === id);
  if (!line) return;
  const product = findProduct(value);
  line.ref = product ? product.ref : value;
  if (product) {
    recordActivity("Référence échantillon consultée", `${product.ref} - ${product.name}`);
  }
  renderSampleLines();
}

function renderSampleLines() {
  ensureSampleTrailingBlankLine();
  sampleLines.innerHTML = sampleLineItems.map((line, index) => `
    <tr data-sample-line="${escapeHtml(line.id)}">
      ${(() => {
        const product = findProduct(line.ref);
        return `
          <td class="quote-ref-cell"><input type="text" value="${escapeHtml(line.ref)}" list="productRefs" placeholder="Référence ${index + 1}" data-sample-field="ref" /></td>
          <td class="quote-name-cell ${product ? "" : "empty-product"}">${product ? escapeHtml(product.name) : "Saisir une référence"}</td>
        `;
      })()}
      <td class="quote-qty-cell"><input type="text" inputmode="numeric" pattern="[0-9]*" value="${escapeHtml(line.qty)}" data-sample-field="qty" aria-label="Nombre d'échantillons" /></td>
      <td><input type="text" value="${escapeHtml(line.comment || "")}" placeholder="Couleur, format, précision..." data-sample-field="comment" /></td>
      <td><button class="icon-button" type="button" data-remove-sample-line="${escapeHtml(line.id)}" aria-label="Supprimer la ligne">&times;</button></td>
    </tr>
  `).join("");
}

function handleSampleClientSearchInput(value) {
  if (selectedSampleClient && normalize(value) !== normalize(selectedSampleClient.name)) {
    resetSampleRequest();
  }
  renderSampleClientSuggestions(value);
}

async function sendSampleRequestDraft() {
  sampleSendStatus.className = "tarif-send-status";
  const validLines = sampleLineItems
    .map((line) => {
      const ref = String(line.ref || "").trim();
      const product = findProduct(ref);
      return {
        ref,
        designation: product?.name || "",
        qty: Math.max(1, Number(line.qty) || 1),
        comment: String(line.comment || "").trim(),
      };
    })
    .filter((line) => line.ref);

  if (samplePersonalMode) refreshSamplePersonalClient();
  if (!selectedSampleClient) {
    sampleSendStatus.textContent = samplePersonalMode ? "Indiquez votre adresse, code postal et ville de domicile." : "Sélectionnez d’abord le client.";
    sampleSendStatus.classList.add("is-error");
    (samplePersonalMode ? samplePersonalFields.Address : sampleClientSearch)?.focus();
    return;
  }

  if (!validLines.length) {
    sampleSendStatus.textContent = "Ajoutez au moins une référence d’échantillon.";
    sampleSendStatus.classList.add("is-error");
    sampleLines.querySelector("input")?.focus();
    return;
  }

  if (isTrainingAccount()) {
    addSampleHistoryItem(selectedSampleClient, validLines, sampleNote.value.trim(), "training");
    showTrainingStatus(sampleSendStatus, "Mode formation : demande d'échantillon validée, aucun e-mail réel envoyé.");
    markTutorialTabDone("sample");
    return;
  }

  if (!tariffConfig.endpoint) {
    sampleSendStatus.textContent = "L’envoi doit d’abord être autorisé côté Google.";
    sampleSendStatus.classList.add("is-warning");
    return;
  }

  const refs = validLines.slice(0, 6).map((line) => `${line.ref} x${line.qty}`).join(", ");
  const more = validLines.length > 6 ? ` + ${validLines.length - 6} autre(s)` : "";
  sendSampleRequest.disabled = true;
  sendSampleRequest.textContent = "Envoi en cours…";
  sampleSendStatus.textContent = "";

  try {
    await postService({
      action: "sendSampleRequest",
      recipient: schullerCommercialRequestEmail,
      destinationEmail: schullerCommercialRequestEmail,
      client: JSON.stringify({
        code: selectedSampleClient.code || "",
        name: selectedSampleClient.name || "",
        sector: selectedSampleClient.sector || "",
        address: selectedSampleClient.billingAddress || selectedSampleClient.deliveryAddress || "",
        zip: selectedSampleClient.billingZip || selectedSampleClient.deliveryZip || "",
        city: selectedSampleClient.billingCity || selectedSampleClient.deliveryCity || "",
      }),
      lines: JSON.stringify(validLines),
      note: selectedSampleClient.personal
        ? [`Échantillons pour le commercial, à livrer à son domicile${selectedSampleClient.phone ? ` (tél. ${selectedSampleClient.phone})` : ""}.`, sampleNote.value.trim()].filter(Boolean).join("\n")
        : sampleNote.value.trim(),
    });
    addSampleHistoryItem(selectedSampleClient, validLines, sampleNote.value.trim(), "sent");
    recordActivity("Demande échantillon envoyée", `${selectedSampleClient.name} - ${refs}${more} - envoyé à ${schullerCommercialRequestEmail}`);
    sampleSendStatus.textContent = `Demande échantillon envoyée à ${schullerCommercialRequestEmail}.`;
    sampleSendStatus.classList.add("is-success");
  } catch (error) {
    sampleSendStatus.textContent = error.message || "L’envoi n’a pas pu être effectué. Réessayez dans quelques instants.";
    sampleSendStatus.classList.add("is-error");
  } finally {
    sendSampleRequest.disabled = false;
    sendSampleRequest.textContent = "Envoyer la demande échantillon";
  }
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function newExpenseLine() {
  return {
    id: crypto.randomUUID(),
    date: todayIsoDate(),
    type: "REPAS MIDI",
    precision: "",
    amount: "",
    vat: "",
    receiptName: "",
    receiptDataUrl: "",
    receiptMimeType: "",
    receiptFile: null,
  };
}

function expenseDraftKey() {
  return `${expenseDraftStorageKey}:${currentUser?.id || "default"}`;
}

function getExpenseDrafts() {
  try {
    const drafts = JSON.parse(localStorage.getItem(expenseDraftKey()) || "[]");
    return Array.isArray(drafts) ? drafts : [];
  } catch (error) {
    localStorage.removeItem(expenseDraftKey());
    return [];
  }
}

function saveExpenseDrafts(drafts) {
  const list = Array.isArray(drafts) ? drafts : [];
  // Le navigateur limite cet espace (~5 Mo) : si des photos d'anciens
  // brouillons le remplissent, on les retire plutot que de bloquer la saisie.
  const attempts = [
    list,
    list.map((draft, index) => (index < 3 ? draft : stripExecutiveDraftReceipts(draft))),
    list.map(stripExecutiveDraftReceipts),
  ];
  for (const attempt of attempts) {
    try {
      localStorage.setItem(expenseDraftKey(), JSON.stringify(attempt));
      return;
    } catch (error) {
      // essai suivant, plus leger
    }
  }
  throw new Error("Stockage du navigateur plein.");
}

// ---- Justificatifs (photos / PDF) des brouillons de frais ----
// Avant : stockes dans localStorage (~5 Mo pour tout le site) -> quelques
// photos suffisaient a bloquer l'enregistrement ("Impossible d'enregistrer
// les justificatifs"). Ils sont maintenant dans IndexedDB (plusieurs
// centaines de Mo), le brouillon ne garde qu'une reference.
const receiptDbName = "schullerReceipts";
let receiptDbPromise = null;

function openReceiptDb() {
  if (!receiptDbPromise) {
    receiptDbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB indisponible"));
        return;
      }
      const request = indexedDB.open(receiptDbName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("receipts");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      receiptDbPromise = null;
      throw error;
    });
  }
  return receiptDbPromise;
}

async function receiptStoreRequest(mode, action) {
  const db = await openReceiptDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("receipts", mode);
    const result = action(tx.objectStore("receipts"));
    tx.oncomplete = () => resolve(result?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Enregistrement annule"));
  });
}

function receiptKey(draftId, lineId) {
  return `${currentUser?.id || "default"}:${draftId}:${lineId}`;
}

// Retourne les lignes a garder dans le brouillon (sans les donnees lourdes).
async function storeDraftReceipts(draftId, lines) {
  const out = [];
  for (const line of lines) {
    if (line.receiptDataUrl) {
      try {
        await receiptStoreRequest("readwrite", (store) => store.put({
          dataUrl: line.receiptDataUrl,
          mimeType: line.receiptMimeType || "",
          name: line.receiptName || "",
        }, receiptKey(draftId, line.id)));
        out.push({ ...line, receiptDataUrl: "", receiptStored: true });
        continue;
      } catch (error) {
        console.warn("Justificatif garde dans le brouillon (IndexedDB indisponible).", error);
      }
    }
    out.push(line);
  }
  return out;
}

async function restoreDraftReceipts(draftId, lines) {
  for (const line of lines) {
    if (!line.receiptStored || line.receiptDataUrl) continue;
    try {
      const saved = await receiptStoreRequest("readonly", (store) => store.get(receiptKey(draftId, line.id)));
      if (saved?.dataUrl) {
        line.receiptDataUrl = saved.dataUrl;
        line.receiptMimeType = saved.mimeType || line.receiptMimeType || "";
      }
    } catch (error) {
      console.warn("Justificatif introuvable sur cet appareil.", error);
    }
  }
  return lines;
}

async function deleteDraftReceipts(draftId) {
  try {
    const prefix = `${currentUser?.id || "default"}:${draftId}:`;
    await receiptStoreRequest("readwrite", (store) => store.delete(IDBKeyRange.bound(prefix, `${prefix}\uffff`)));
  } catch (error) {
    // rien a nettoyer
  }
}

function parseServerDateTime(value) {
  const match = String(value || "").match(/^(\d{2})\/(\d{2})\/(\d{4})[ ,]+(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const [, day, month, year, hour, minute, second] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second || 0));
  return Number.isNaN(date.getTime()) ? null : date;
}

// Filet de securite : les brouillons de frais ne vivent que dans le localStorage du navigateur.
// A la connexion, on recupere depuis le serveur les notes deja enregistrees/envoyees (sans les
// photos de justificatifs, non stockees cote Drive) pour reconstituer l'historique si l'appareil
// ou le navigateur a change, ou si le cache local a ete efface.
async function syncExpenseDraftsFromServer() {
  if (!currentUser || currentUser.role === "admin" || isTrainingAccount(currentUser)) return;
  try {
    const result = await postService({ action: "getMyExpenseDrafts" });
    const serverReports = Array.isArray(result?.reports) ? result.reports : [];
    if (!serverReports.length) return;
    const localDrafts = getExpenseDrafts();
    const localIds = new Set(localDrafts.map((item) => item.id));
    let added = 0;
    serverReports.forEach((report) => {
      if (!report?.id || localIds.has(report.id)) return;
      const parsedDate = parseServerDateTime(report.updatedAt);
      localDrafts.push({
        id: report.id,
        title: report.title || report.period || "Note de frais",
        period: report.period || "",
        note: report.note || "",
        lines: (report.lines || []).map((line) => ({ ...line, receiptDataUrl: "", receiptMimeType: "" })),
        totals: report.totals || {},
        status: report.status === "Envoyé" ? "sent" : undefined,
        createdAt: (parsedDate || new Date()).toISOString(),
        updatedAt: (parsedDate || new Date()).toISOString(),
        updatedLabel: parsedDate ? parsedDate.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : (report.updatedAt || ""),
      });
      added += 1;
    });
    if (added) {
      saveExpenseDrafts(localDrafts.slice(0, 60));
      renderExpenseHistory();
    }
  } catch (error) {
    // Recuperation silencieuse : si le serveur ne repond pas, l'historique local reste tel quel.
  }
}

function getExpenseDraftTitle() {
  const period = expensesPeriod?.value.trim();
  if (period) return period;
  const date = new Date();
  return `Frais du ${date.toLocaleDateString("fr-FR")}`;
}

function getExpenseDraftTotals(linesToUse = expenseLineItems) {
  const refunds = getExpenseRefunds(linesToUse);
  return linesToUse.reduce((acc, line, index) => {
    acc.amount += parseAmount(line.amount);
    acc.vat += getExpenseVatForTotals(line);
    acc.refund += refunds[index] || 0;
    return acc;
  }, { amount: 0, vat: 0, refund: 0 });
}

function serializeExpenseLine(line) {
  return {
    id: line.id || crypto.randomUUID(),
    date: line.date || todayIsoDate(),
    type: line.type || "REPAS MIDI",
    precision: line.precision || "",
    amount: line.amount || "",
    vat: line.vat || "",
    receiptName: line.receiptName || "",
    receiptDataUrl: line.receiptDataUrl || "",
    receiptMimeType: line.receiptMimeType || "",
  };
}

function normalizeExpenseLine(line) {
  return {
    ...newExpenseLine(),
    ...serializeExpenseLine(line || {}),
    receiptFile: null,
  };
}

function parseAmount(value) {
  if (value === null || value === undefined || value === "") return 0;
  const normalizedValue = String(value).replace(/\s/g, "").replace(",", ".");
  const number = Number(normalizedValue);
  return Number.isFinite(number) ? number : 0;
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getExpenseRefunds(linesToCompute = expenseLineItems) {
  const dinnerByDate = new Map();
  const hasHotelByDate = new Map();
  linesToCompute.forEach((line) => {
    const amount = parseAmount(line.amount);
    if (!line.date || !amount) return;
    if (line.type === "REPAS SOIR") dinnerByDate.set(line.date, roundMoney((dinnerByDate.get(line.date) || 0) + amount));
    if (line.type === "HOTEL") hasHotelByDate.set(line.date, true);
  });
  return linesToCompute.map((line) => {
    const amount = parseAmount(line.amount);
    if (!amount) return 0;
    if (line.type === "REPAS MIDI") return roundMoney(Math.min(amount, expenseLunchLimit));
    if (line.type === "REPAS SOIR") return roundMoney(hasHotelByDate.get(line.date) ? amount : Math.min(amount, expenseDinnerLimit));
    if (line.type === "HOTEL") {
      const dinnerAmount = dinnerByDate.get(line.date) || 0;
      return roundMoney(Math.min(amount, Math.max(0, expenseHotelDinnerLimit - dinnerAmount)));
    }
    return roundMoney(amount);
  });
}

function getExpenseVatForTotals(line) {
  const amount = parseAmount(line.amount);
  const vat = parseAmount(line.vat);
  if (line.type === "REPAS MIDI" && amount >= expenseLunchLimit) return 2;
  return vat;
}

function renderExpenses() {
  if (!expensesLines) return;
  const refunds = getExpenseRefunds();
  expensesLines.innerHTML = expenseLineItems.map((line, index) => {
    const refunded = refunds[index] || 0;
    const amount = parseAmount(line.amount);
    const warning = amount && refunded < amount ? `<small class="expense-warning">Plafond appliqué : ${escapeHtml(formatter.format(refunded))}</small>` : "";
    return `
      <tr data-expense-line="${escapeHtml(line.id)}">
        <td><input type="date" value="${escapeHtml(line.date)}" data-expense-field="date" /></td>
        <td><select data-expense-field="type">${expenseTypes.map((type) => `<option value="${escapeHtml(type)}" ${line.type === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}</select></td>
        <td><input type="text" value="${escapeHtml(line.precision)}" placeholder="Client, hôtel, détail..." data-expense-field="precision" /></td>
        <td><input type="text" inputmode="decimal" value="${escapeHtml(line.amount)}" placeholder="0,00" data-expense-field="amount" /></td>
        <td><input type="text" inputmode="decimal" value="${escapeHtml(line.vat)}" placeholder="0,00" data-expense-field="vat" /></td>
        <td><strong>${escapeHtml(formatter.format(refunded))}</strong>${warning}</td>
        <td>
          <label class="expense-upload">
            <input type="file" accept="image/*,.pdf" data-expense-field="receipt" />
            <span>${line.receiptName ? escapeHtml(line.receiptName) : "Ajouter une photo ou un fichier"}</span>
          </label>
        </td>
        <td><button class="icon-button" type="button" data-remove-expense-line="${escapeHtml(line.id)}" aria-label="Supprimer la ligne">&times;</button></td>
      </tr>`;
  }).join("");
  updateExpenseSummary();
  renderExpenseHistory();
}

function updateExpenseSummary() {
  if (!expensesTotalAmount || !expensesTotalVat || !expensesTotalRefund || !expensesStatus) return;
  const totals = getExpenseDraftTotals();
  expensesTotalAmount.textContent = formatter.format(roundMoney(totals.amount));
  expensesTotalVat.textContent = formatter.format(roundMoney(totals.vat));
  expensesTotalRefund.textContent = formatter.format(roundMoney(totals.refund));
  const filledCount = expenseLineItems.filter((line) => parseAmount(line.amount) > 0).length;
  const draftLabel = activeExpenseDraftId ? " · brouillon ouvert" : "";
  expensesStatus.textContent = `${filledCount} ligne${filledCount > 1 ? "s" : ""}${draftLabel}`;
}

function resetExpenses() {
  activeExpenseDraftId = null;
  expenseLineItems = [newExpenseLine()];
  if (expensesPeriod) expensesPeriod.value = "";
  if (expensesNote) expensesNote.value = "";
  if (expensesSendStatus) {
    expensesSendStatus.textContent = "";
    expensesSendStatus.className = "tarif-send-status";
  }
  renderExpenses();
}

function renderExpenseHistory() {
  if (!expenseHistoryList) return;
  const query = normalize(expenseHistorySearch?.value || "");
  const drafts = getExpenseDrafts()
    .filter((draft) => !query || normalize(`${draft.title} ${draft.note} ${draft.updatedLabel}`).includes(query))
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  if (!drafts.length) {
    expenseHistoryList.innerHTML = `<p class="empty-state">Aucune note de frais enregistrée pour le moment.</p>`;
    return;
  }
  expenseHistoryList.innerHTML = drafts.map((draft) => {
    const totals = draft.totals || getExpenseDraftTotals((draft.lines || []).map(normalizeExpenseLine));
    const receiptCount = Number(draft.receiptCount) || (draft.lines || []).filter((line) => line.receiptName).length;
    const active = draft.id === activeExpenseDraftId ? " is-active" : "";
    const statusLabel = draft.status === "sent" ? "Envoyé" : "Brouillon";
    return `
      <article class="expense-history-item${active}" data-expense-draft="${escapeHtml(draft.id)}">
        <button class="expense-history-open" type="button" data-open-expense-draft="${escapeHtml(draft.id)}">
          <strong>${escapeHtml(draft.title || "Note de frais")}</strong>
          <span>${escapeHtml(statusLabel)} · ${escapeHtml(draft.updatedLabel || "Non datée")} · ${(draft.lines || []).length} ligne(s) · ${receiptCount} justificatif(s)</span>
          <em>${escapeHtml(formatter.format(roundMoney(totals.refund || 0)))} net à payer</em>
        </button>
        <div class="expense-history-actions">
          <button type="button" data-rename-expense-draft="${escapeHtml(draft.id)}">Renommer</button>
          <button type="button" data-delete-expense-draft="${escapeHtml(draft.id)}" aria-label="Supprimer la note">&times;</button>
        </div>
      </article>
    `;
  }).join("");
}

function updateExpenseLine(id, field, value) {
  const line = expenseLineItems.find((item) => item.id === id);
  if (!line) return;
  line[field] = value;
  renderExpenses();
}

function setExpenseLineField(id, field, value) {
  const line = expenseLineItems.find((item) => item.id === id);
  if (!line) return;
  line[field] = value;
  updateExpenseSummary();
}

function addExpenseLineItem() {
  expenseLineItems.push(newExpenseLine());
  renderExpenses();
}

function removeExpenseLine(id) {
  expenseLineItems = expenseLineItems.filter((line) => line.id !== id);
  if (!expenseLineItems.length) expenseLineItems.push(newExpenseLine());
  renderExpenses();
}

async function hydrateExpenseLineForDraft(line) {
  const base = serializeExpenseLine(line);
  if (line.receiptFile) {
    const dataUrl = line.receiptFile.type.startsWith("image/") ? await resizeImageDataUrl(line.receiptFile, 1200, 0.72) : await fileToDataUrl(line.receiptFile);
    base.receiptDataUrl = dataUrl;
    base.receiptMimeType = line.receiptFile.type.includes("pdf") ? "application/pdf" : "image/jpeg";
    base.receiptName = line.receiptName || line.receiptFile.name || "justificatif";
  }
  return base;
}

async function saveCurrentExpenseDraft() {
  if (!currentUser || currentUser.role === "admin") return;
  if (expensesSendStatus) {
    expensesSendStatus.textContent = "Enregistrement de la note de frais…";
    expensesSendStatus.className = "tarif-send-status";
  }
  try {
    const linesToSave = [];
    for (const line of expenseLineItems) {
      linesToSave.push(await hydrateExpenseLineForDraft(line));
    }
    const now = new Date();
    const title = getExpenseDraftTitle();
    const draftId = activeExpenseDraftId || crypto.randomUUID();
    const storedLines = await storeDraftReceipts(draftId, linesToSave);
    const draft = {
      id: draftId,
      title,
      period: expensesPeriod?.value.trim() || title,
      note: expensesNote?.value.trim() || "",
      lines: storedLines,
      totals: getExpenseDraftTotals(linesToSave),
      createdAt: activeExpenseDraftId ? undefined : now.toISOString(),
      updatedAt: now.toISOString(),
      updatedLabel: now.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
    };
    const drafts = getExpenseDrafts();
    const existingIndex = drafts.findIndex((item) => item.id === draft.id);
    if (existingIndex >= 0) {
      draft.createdAt = drafts[existingIndex].createdAt || draft.updatedAt;
      drafts[existingIndex] = draft;
    } else {
      draft.createdAt = draft.updatedAt;
      drafts.unshift(draft);
    }
    saveExpenseDrafts(drafts.slice(0, 40));
    activeExpenseDraftId = draft.id;
    try {
      await postService({
        action: "saveExpenseDraftSummary",
        report: JSON.stringify({
          id: draft.id,
          title: draft.title,
          period: draft.period,
          note: draft.note,
          // Les photos restent sur l'appareil : inutile de les envoyer ici.
          lines: draft.lines.map(({ receiptDataUrl, ...line }) => line),
        }),
      });
    } catch (error) {
      // Le brouillon reste sauvegardé localement même si Google répond lentement.
    }
    if (expensesSendStatus) {
      expensesSendStatus.textContent = `Note de frais enregistrée : ${title}.`;
      expensesSendStatus.classList.add("is-success");
    }
    renderExpenses();
  } catch (error) {
    if (expensesSendStatus) {
      expensesSendStatus.textContent = "Impossible d'enregistrer les justificatifs. Essaie avec moins de photos ou envoie la note directement.";
      expensesSendStatus.classList.add("is-error");
    }
  }
}

async function openExpenseDraft(id) {
  const draft = getExpenseDrafts().find((item) => item.id === id);
  if (!draft) return;
  activeExpenseDraftId = draft.id;
  expenseLineItems = await restoreDraftReceipts(draft.id, (draft.lines || []).map((line) => ({ ...normalizeExpenseLine(line), receiptStored: Boolean(line.receiptStored) })));
  if (!expenseLineItems.length) expenseLineItems = [newExpenseLine()];
  if (expensesPeriod) expensesPeriod.value = draft.period || draft.title || "";
  if (expensesNote) expensesNote.value = draft.note || "";
  if (expensesSendStatus) {
    expensesSendStatus.textContent = `Brouillon ouvert : ${draft.title || "note de frais"}.`;
    expensesSendStatus.className = "tarif-send-status is-success";
  }
  renderExpenses();
  expensesView?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function saveSentExpenseHistory(lines, receiptEntries, period, note) {
  const now = new Date();
  const title = period || `Frais envoyés du ${now.toLocaleDateString("fr-FR")}`;
  const historyLines = lines.map((line) => ({
    id: crypto.randomUUID(),
    date: line.date || "",
    type: line.type || "",
    precision: line.precision || "",
    amount: line.amount || "",
    vat: line.vat || "",
    refund: line.refund || "",
    receiptName: line.receiptName || "",
    receiptDataUrl: "",
    receiptMimeType: "",
  }));
  const item = {
    id: `sent-${crypto.randomUUID()}`,
    title,
    period: title,
    note,
    status: "sent",
    lines: historyLines,
    totals: {
      amount: historyLines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0),
      vat: historyLines.reduce((sum, line) => sum + (Number(line.vat) || 0), 0),
      refund: historyLines.reduce((sum, line) => sum + (Number(line.refund) || 0), 0),
    },
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    updatedLabel: `Envoyé le ${now.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}`,
    receiptCount: receiptEntries.length,
  };
  saveExpenseDrafts([item, ...getExpenseDrafts().filter((draft) => draft.id !== activeExpenseDraftId)].slice(0, 60));
  activeExpenseDraftId = item.id;
}

function renameExpenseDraft(id) {
  const drafts = getExpenseDrafts();
  const draft = drafts.find((item) => item.id === id);
  if (!draft) return;
  const title = window.prompt("Nouveau nom de la note de frais :", draft.title || "");
  if (!title || !title.trim()) return;
  draft.title = title.trim();
  draft.period = title.trim();
  draft.updatedAt = new Date().toISOString();
  draft.updatedLabel = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  saveExpenseDrafts(drafts);
  if (activeExpenseDraftId === id && expensesPeriod) expensesPeriod.value = draft.period;
  renderExpenseHistory();
}

function deleteExpenseDraft(id) {
  const draft = getExpenseDrafts().find((item) => item.id === id);
  if (!draft) return;
  if (!window.confirm(`Supprimer la note de frais "${draft.title || "sans nom"}" ?`)) return;
  saveExpenseDrafts(getExpenseDrafts().filter((item) => item.id !== id));
  deleteDraftReceipts(id);
  if (activeExpenseDraftId === id) resetExpenses();
  else renderExpenseHistory();
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resizeImageDataUrl(file, maxSize = 1600, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.onerror = reject;
      image.src = String(reader.result || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function prepareExpenseReceipt(line, index) {
  if (!line.receiptFile && !line.receiptDataUrl) return null;
  const file = line.receiptFile;
  const dataUrl = file ? (file.type.startsWith("image/") ? await resizeImageDataUrl(file) : await fileToDataUrl(file)) : line.receiptDataUrl;
  const mimeType = file ? (file.type.includes("pdf") ? "application/pdf" : "image/jpeg") : (line.receiptMimeType || "image/jpeg");
  const extension = mimeType.includes("pdf") ? "pdf" : "jpg";
  const safeDate = (line.date || "sans-date").replaceAll("/", "-");
  const safeType = normalize(line.type || "frais").replace(/[^a-z0-9]+/g, "-") || "frais";
  return {
    name: line.receiptName || `${String(index + 1).padStart(2, "0")}-${safeDate}-${safeType}.${extension}`,
    mimeType,
    dataUrl,
  };
}

async function sendExpenseReportDraft() {
  if (!currentUser || currentUser.role === "admin") return;
  const filledLines = expenseLineItems
    .map((line, index) => ({ ...line, index, amountNumber: parseAmount(line.amount), vatNumber: parseAmount(line.vat) }))
    .filter((line) => line.date || line.type || line.precision || line.amountNumber || line.vatNumber || line.receiptFile || line.receiptDataUrl);
  if (!filledLines.length || !filledLines.some((line) => line.amountNumber > 0)) {
    expensesSendStatus.textContent = "Ajoute au moins une ligne de frais avec un montant.";
    expensesSendStatus.classList.add("is-error");
    return;
  }
  if (isTrainingAccount()) {
    expensesSendStatus.className = "tarif-send-status";
    showTrainingStatus(expensesSendStatus, "Mode formation : note de frais validée, aucun e-mail réel envoyé.");
    markTutorialTabDone("expenses");
    return;
  }
  sendExpenseReport.disabled = true;
  sendExpenseReport.textContent = "Envoi en cours…";
  expensesSendStatus.textContent = "Préparation du fichier Excel et des justificatifs…";
  expensesSendStatus.className = "tarif-send-status";
  try {
    const refunds = getExpenseRefunds(expenseLineItems);
    const receiptEntries = [];
    for (const line of filledLines) {
      const receipt = await prepareExpenseReceipt(line, line.index);
      if (receipt) receiptEntries.push({ lineId: line.id, ...receipt });
    }
    const payloadLines = filledLines.map((line) => ({
      date: line.date,
      type: line.type,
      precision: line.precision,
      amount: line.amountNumber,
      vat: getExpenseVatForTotals(line),
      refund: refunds[line.index] || 0,
      receiptName: receiptEntries.find((receipt) => receipt.lineId === line.id)?.name || "",
    }));
    const result = await postService({
      action: "sendExpenseReport",
      draftId: activeExpenseDraftId || "",
      recipient: schullerOperationsEmail,
      destinationEmail: schullerOperationsEmail,
      period: expensesPeriod.value.trim(),
      note: expensesNote.value.trim(),
      lines: JSON.stringify(payloadLines),
      receipts: JSON.stringify(receiptEntries.map(({ lineId, ...receipt }) => receipt)),
    });
    const successMessage = result.message || `Frais envoyés à ${schullerOperationsEmail}.`;
    recordActivity("Frais envoyés", `${payloadLines.length} ligne(s) - ${formatter.format(payloadLines.reduce((sum, line) => sum + (Number(line.refund) || 0), 0))}`);
    saveSentExpenseHistory(payloadLines, receiptEntries, expensesPeriod.value.trim(), expensesNote.value.trim());
    resetExpenses();
    expensesSendStatus.textContent = successMessage;
    expensesSendStatus.classList.add("is-success");
  } catch (error) {
    expensesSendStatus.textContent = error.message || "L'envoi des frais a échoué.";
    expensesSendStatus.classList.add("is-error");
  } finally {
    sendExpenseReport.disabled = false;
    sendExpenseReport.textContent = "Envoyer mes frais";
  }
}

function newExecutiveExpenseLine() {
  return {
    id: crypto.randomUUID(),
    date: todayIsoDate(),
    type: "REPAS",
    precision: "",
    amount: "",
    vat: "",
    receiptName: "",
    receiptDataUrl: "",
    receiptMimeType: "",
    receiptFile: null,
  };
}

function getExecutiveExpenseTotals() {
  return executiveExpenseLineItems.reduce((acc, line) => {
    acc.amount += parseAmount(line.amount);
    acc.vat += parseAmount(line.vat);
    return acc;
  }, { amount: 0, vat: 0 });
}

function executiveExpenseDraftKey() {
  return `${executiveExpenseDraftStorageKey}:${currentUser?.id || "admin"}`;
}

function getExecutiveExpenseDrafts() {
  try {
    const drafts = JSON.parse(localStorage.getItem(executiveExpenseDraftKey()) || "[]");
    return Array.isArray(drafts) ? drafts : [];
  } catch (error) {
    localStorage.removeItem(executiveExpenseDraftKey());
    return [];
  }
}

// Historique partage (Firebase) : le meme sur le PC et le telephone.
// Le navigateur garde en plus une copie locale avec les photos des
// justificatifs des brouillons (le serveur ne garde que leur nom).
let executiveExpenseServerDrafts = null;

function stripExecutiveDraftReceipts(draft) {
  return {
    ...draft,
    lines: (draft?.lines || []).map(({ receiptDataUrl, receiptMimeType, receiptFile, ...rest }) => rest),
  };
}

function saveExecutiveExpenseDrafts(drafts) {
  const list = Array.isArray(drafts) ? drafts : [];
  const key = executiveExpenseDraftKey();
  // Les photos peuvent depasser la place du navigateur (~5 Mo) : on garde
  // alors les photos des 3 notes les plus recentes seulement, puis aucune.
  const attempts = [
    list,
    list.map((draft, index) => (index < 3 ? draft : stripExecutiveDraftReceipts(draft))),
    list.map(stripExecutiveDraftReceipts),
  ];
  for (const attempt of attempts) {
    try {
      localStorage.setItem(key, JSON.stringify(attempt));
      return;
    } catch (error) {
      // essai suivant, plus leger
    }
  }
  console.warn("Frais dirigeants : stockage local plein, historique conserve sur le serveur uniquement.");
}

function getMergedExecutiveExpenseDrafts() {
  const byId = new Map();
  (executiveExpenseServerDrafts || []).forEach((draft) => { if (draft?.id) byId.set(draft.id, draft); });
  getExecutiveExpenseDrafts().forEach((draft) => {
    if (!draft?.id) return;
    const server = byId.get(draft.id);
    if (!server || String(draft.updatedAt || "") >= String(server.updatedAt || "")) byId.set(draft.id, { ...(server || {}), ...draft });
  });
  return [...byId.values()];
}

function canSyncExecutiveExpenses() {
  return Boolean(currentUser && currentUser.role === "admin" && !isLocalAdminSession());
}

async function pushExecutiveExpenseToServer(draft, replaceId = "") {
  if (!draft?.id || !canSyncExecutiveExpenses()) return;
  try {
    const result = await postService({
      action: "saveExecutiveExpense",
      draft: JSON.stringify(stripExecutiveDraftReceipts(draft)),
      replaceId: replaceId && replaceId !== draft.id ? replaceId : "",
      background: true,
    });
    const saved = result.draft || stripExecutiveDraftReceipts(draft);
    executiveExpenseServerDrafts = [saved, ...(executiveExpenseServerDrafts || []).filter((item) => item.id !== saved.id && item.id !== replaceId)];
  } catch (error) {
    console.warn("Frais dirigeants : synchronisation impossible pour le moment.", error);
  }
}

async function loadExecutiveExpenseHistory() {
  if (!canSyncExecutiveExpenses()) {
    renderExecutiveExpenseHistory();
    return;
  }
  try {
    const result = await postService({ action: "getExecutiveExpenses", background: true });
    executiveExpenseServerDrafts = Array.isArray(result.drafts) ? result.drafts : [];
    renderExecutiveExpenseHistory();
    // Notes enregistrees avant cette mise a jour (seulement sur cet appareil) :
    // on les envoie une fois sur le serveur pour les retrouver partout.
    const serverIds = new Set(executiveExpenseServerDrafts.map((draft) => draft.id));
    const localOnly = getExecutiveExpenseDrafts().filter((draft) => draft?.id && !serverIds.has(draft.id));
    for (const draft of localOnly) await pushExecutiveExpenseToServer(draft);
  } catch (error) {
    console.warn("Frais dirigeants : historique serveur indisponible.", error);
  }
  renderExecutiveExpenseHistory();
}

function getExecutiveExpenseDraftTitle() {
  const owner = executiveExpenseOwner?.value.trim();
  const period = executiveExpensesPeriod?.value.trim();
  if (owner && period) return `${owner} · ${period}`;
  if (owner) return owner;
  if (period) return period;
  return `Frais dirigeants du ${new Date().toLocaleDateString("fr-FR")}`;
}

function renderExecutiveExpenseHistory() {
  if (!executiveExpenseHistoryList) return;
  const query = normalize(executiveExpenseHistorySearch?.value || "");
  const drafts = getMergedExecutiveExpenseDrafts()
    .filter((draft) => !query || normalize(`${draft.title} ${draft.owner} ${draft.period} ${draft.note} ${draft.updatedLabel}`).includes(query))
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  if (!drafts.length) {
    executiveExpenseHistoryList.innerHTML = executiveExpenseServerDrafts === null && canSyncExecutiveExpenses()
      ? `<p class="empty-state">Chargement de l'historique…</p>`
      : `<p class="empty-state">Aucune note de frais dirigeants enregistrée pour le moment.</p>`;
    return;
  }
  executiveExpenseHistoryList.innerHTML = drafts.map((draft) => {
    const totals = draft.totals || getExecutiveExpenseTotalsFor(draft.lines || []);
    const receiptCount = draft.receiptCount || (draft.lines || []).filter((line) => line.receiptName).length;
    const active = draft.id === activeExecutiveExpenseDraftId ? " is-active" : "";
    const statusLabel = draft.status === "sent" ? "Envoyé" : "Brouillon";
    return `
      <article class="expense-history-item${active}" data-executive-expense-draft="${escapeHtml(draft.id)}">
        <button class="expense-history-open" type="button" data-open-executive-expense-draft="${escapeHtml(draft.id)}">
          <strong>${escapeHtml(draft.title || "Frais dirigeants")}</strong>
          <span>${/^envoy/i.test(draft.updatedLabel || "") ? "" : `${escapeHtml(statusLabel)} · `}${escapeHtml(draft.updatedLabel || "Non daté")} · ${(draft.lines || []).length} ligne(s) · ${receiptCount} justificatif(s)</span>
          <em>${escapeHtml(formatter.format(roundMoney(totals.amount || 0)))} TTC</em>
        </button>
        <div class="expense-history-actions">
          <button type="button" data-delete-executive-expense-draft="${escapeHtml(draft.id)}" aria-label="Supprimer la note">&times;</button>
        </div>
      </article>
    `;
  }).join("");
}

function getExecutiveExpenseTotalsFor(lines) {
  return (lines || []).reduce((acc, line) => {
    acc.amount += parseAmount(line.amount);
    acc.vat += parseAmount(line.vat);
    return acc;
  }, { amount: 0, vat: 0 });
}

async function openExecutiveExpenseDraft(id) {
  const draft = getMergedExecutiveExpenseDrafts().find((item) => item.id === id);
  if (!draft) return;
  activeExecutiveExpenseDraftId = draft.id;
  executiveExpenseLineItems = await restoreDraftReceipts(draft.id, (draft.lines || []).map((line) => ({ ...normalizeExecutiveExpenseLine(line), receiptStored: Boolean(line.receiptStored) })));
  if (!executiveExpenseLineItems.length) executiveExpenseLineItems = [newExecutiveExpenseLine()];
  if (executiveExpenseOwner) executiveExpenseOwner.value = draft.owner || "";
  if (executiveExpensesPeriod) executiveExpensesPeriod.value = draft.period || "";
  if (executiveExpensesNote) executiveExpensesNote.value = draft.note || "";
  if (executiveExpensesSendStatus) {
    executiveExpensesSendStatus.textContent = `Note ouverte : ${draft.title || "frais dirigeants"}.`;
    executiveExpensesSendStatus.className = "tarif-send-status is-success";
  }
  renderExecutiveExpenses();
  adminExecutiveExpensesView?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function deleteExecutiveExpenseDraft(id) {
  const draft = getMergedExecutiveExpenseDrafts().find((item) => item.id === id);
  if (!draft) return;
  if (!window.confirm(`Supprimer la note "${draft.title || "sans nom"}" ?`)) return;
  saveExecutiveExpenseDrafts(getExecutiveExpenseDrafts().filter((item) => item.id !== id));
  deleteDraftReceipts(id);
  if (executiveExpenseServerDrafts) executiveExpenseServerDrafts = executiveExpenseServerDrafts.filter((item) => item.id !== id);
  if (canSyncExecutiveExpenses()) {
    postService({ action: "deleteExecutiveExpense", id, background: true })
      .catch((error) => console.warn("Frais dirigeants : suppression serveur impossible.", error));
  }
  if (activeExecutiveExpenseDraftId === id) resetExecutiveExpensesForm();
  else renderExecutiveExpenseHistory();
}

function saveSentExecutiveExpenseHistory(lines, receiptEntries, owner, period, note) {
  const now = new Date();
  const title = [owner, period].filter(Boolean).join(" · ") || `Frais dirigeants envoyés du ${now.toLocaleDateString("fr-FR")}`;
  const historyLines = lines.map((line) => ({
    id: crypto.randomUUID(),
    date: line.date || "",
    type: line.type || "",
    precision: line.precision || "",
    amount: line.amount || "",
    vat: line.vat || "",
    receiptName: line.receiptName || "",
    receiptDataUrl: "",
    receiptMimeType: "",
  }));
  const item = {
    id: `sent-${crypto.randomUUID()}`,
    title,
    owner: owner || "",
    period: period || "",
    note: note || "",
    status: "sent",
    lines: historyLines,
    totals: getExecutiveExpenseTotalsFor(historyLines),
    updatedAt: now.toISOString(),
    updatedLabel: `Envoyé le ${now.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}`,
    receiptCount: receiptEntries.length,
  };
  const replacedDraftId = activeExecutiveExpenseDraftId || "";
  saveExecutiveExpenseDrafts([item, ...getExecutiveExpenseDrafts().filter((draft) => draft.id !== replacedDraftId)].slice(0, 60));
  activeExecutiveExpenseDraftId = item.id;
  pushExecutiveExpenseToServer(item, replacedDraftId);
}

function serializeExecutiveExpenseLine(line) {
  return {
    id: line.id || crypto.randomUUID(),
    date: line.date || todayIsoDate(),
    type: line.type || "REPAS",
    precision: line.precision || "",
    amount: line.amount || "",
    vat: line.vat || "",
    receiptName: line.receiptName || "",
    receiptDataUrl: line.receiptDataUrl || "",
    receiptMimeType: line.receiptMimeType || "",
  };
}

function normalizeExecutiveExpenseLine(line) {
  return {
    ...newExecutiveExpenseLine(),
    ...serializeExecutiveExpenseLine(line || {}),
    receiptFile: null,
  };
}

function ensureExecutiveExpenseLines() {
  if (!executiveExpenseLineItems.length) executiveExpenseLineItems = [newExecutiveExpenseLine()];
}

function renderExecutiveExpenses() {
  if (!executiveExpensesLines) return;
  ensureExecutiveExpenseLines();
  executiveExpensesLines.innerHTML = executiveExpenseLineItems.map((line) => `
    <tr data-executive-expense-line="${escapeHtml(line.id)}">
      <td><input type="date" value="${escapeHtml(line.date)}" data-executive-expense-field="date" /></td>
      <td><select data-executive-expense-field="type">${executiveExpenseTypes.map((type) => `<option value="${escapeHtml(type)}" ${line.type === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}</select></td>
      <td><input type="text" value="${escapeHtml(line.precision)}" placeholder="Client, fournisseur, détail..." data-executive-expense-field="precision" /></td>
      <td><input type="text" inputmode="decimal" value="${escapeHtml(line.amount)}" placeholder="0,00" data-executive-expense-field="amount" /></td>
      <td><input type="text" inputmode="decimal" value="${escapeHtml(line.vat)}" placeholder="0,00" data-executive-expense-field="vat" /></td>
      <td>
        <label class="expense-upload">
          <input type="file" accept="image/*,.pdf" data-executive-expense-field="receipt" />
          <span>${line.receiptName ? escapeHtml(line.receiptName) : "Ajouter une photo ou un fichier"}</span>
        </label>
      </td>
      <td><button class="icon-button" type="button" data-remove-executive-expense-line="${escapeHtml(line.id)}" aria-label="Supprimer la ligne">&times;</button></td>
    </tr>
  `).join("");
  updateExecutiveExpenseSummary();
  renderExecutiveExpenseHistory();
}

function updateExecutiveExpenseSummary() {
  if (!executiveExpensesTotalAmount || !executiveExpensesTotalVat || !executiveExpensesStatus) return;
  const totals = getExecutiveExpenseTotals();
  executiveExpensesTotalAmount.textContent = formatter.format(roundMoney(totals.amount));
  executiveExpensesTotalVat.textContent = formatter.format(roundMoney(totals.vat));
  const filledCount = executiveExpenseLineItems.filter((line) => parseAmount(line.amount) > 0).length;
  const draftLabel = activeExecutiveExpenseDraftId ? " · brouillon ouvert" : "";
  executiveExpensesStatus.textContent = `${filledCount} ligne${filledCount > 1 ? "s" : ""}${draftLabel}`;
}

function resetExecutiveExpensesForm() {
  activeExecutiveExpenseDraftId = null;
  executiveExpenseLineItems = [newExecutiveExpenseLine()];
  if (executiveExpenseOwner) executiveExpenseOwner.value = "";
  if (executiveExpensesPeriod) executiveExpensesPeriod.value = "";
  if (executiveExpensesNote) executiveExpensesNote.value = "";
  if (executiveExpensesSendStatus) {
    executiveExpensesSendStatus.textContent = "";
    executiveExpensesSendStatus.className = "tarif-send-status";
  }
  renderExecutiveExpenses();
}

async function saveCurrentExecutiveExpenseDraft() {
  if (!currentUser || currentUser.role !== "admin") return;
  syncExecutiveExpenseLinesFromDom();
  if (executiveExpensesSendStatus) {
    executiveExpensesSendStatus.textContent = "Enregistrement de la note…";
    executiveExpensesSendStatus.className = "tarif-send-status";
  }
  try {
    const linesToSave = [];
    for (const line of executiveExpenseLineItems) {
      linesToSave.push(await hydrateExpenseLineForDraft({ ...line, type: line.type || "REPAS" }));
    }
    const now = new Date();
    const title = getExecutiveExpenseDraftTitle();
    const executiveDraftId = activeExecutiveExpenseDraftId || crypto.randomUUID();
    const storedExecutiveLines = await storeDraftReceipts(executiveDraftId, linesToSave.map(serializeExecutiveExpenseLine));
    const draft = {
      id: executiveDraftId,
      title,
      owner: executiveExpenseOwner?.value.trim() || "",
      period: executiveExpensesPeriod?.value.trim() || "",
      note: executiveExpensesNote?.value.trim() || "",
      lines: storedExecutiveLines,
      totals: getExecutiveExpenseTotals(),
      updatedAt: now.toISOString(),
      updatedLabel: now.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
    };
    const drafts = getExecutiveExpenseDrafts();
    const existingIndex = drafts.findIndex((item) => item.id === draft.id);
    if (existingIndex >= 0) drafts[existingIndex] = draft;
    else drafts.unshift(draft);
    saveExecutiveExpenseDrafts(drafts.slice(0, 40));
    activeExecutiveExpenseDraftId = draft.id;
    pushExecutiveExpenseToServer(draft);
    if (executiveExpensesSendStatus) {
      executiveExpensesSendStatus.textContent = `Note enregistrée : ${title}.`;
      executiveExpensesSendStatus.className = "tarif-send-status is-success";
    }
    renderExecutiveExpenses();
  } catch (error) {
    if (executiveExpensesSendStatus) {
      executiveExpensesSendStatus.textContent = "Impossible d'enregistrer les justificatifs. Essaie avec moins de photos.";
      executiveExpensesSendStatus.className = "tarif-send-status is-error";
    }
  }
}

function setExecutiveExpenseLineField(id, field, value) {
  const line = executiveExpenseLineItems.find((item) => item.id === id);
  if (!line) return;
  line[field] = value;
  updateExecutiveExpenseSummary();
}

function updateExecutiveExpenseLine(id, field, value) {
  const line = executiveExpenseLineItems.find((item) => item.id === id);
  if (!line) return;
  line[field] = value;
  renderExecutiveExpenses();
}

function addExecutiveExpenseLineItem() {
  executiveExpenseLineItems.push(newExecutiveExpenseLine());
  renderExecutiveExpenses();
}

function removeExecutiveExpenseLine(id) {
  executiveExpenseLineItems = executiveExpenseLineItems.filter((line) => line.id !== id);
  if (!executiveExpenseLineItems.length) executiveExpenseLineItems.push(newExecutiveExpenseLine());
  renderExecutiveExpenses();
}

function syncExecutiveExpenseLinesFromDom() {
  executiveExpensesLines?.querySelectorAll("[data-executive-expense-line]").forEach((row) => {
    const line = executiveExpenseLineItems.find((item) => item.id === row.dataset.executiveExpenseLine);
    if (!line) return;
    row.querySelectorAll("[data-executive-expense-field]").forEach((fieldEl) => {
      const field = fieldEl.dataset.executiveExpenseField;
      if (!field || field === "receipt") return;
      line[field] = fieldEl.value;
    });
  });
}

function exportExecutiveExpenseCsv(linesToExport, owner, receiptEntries = []) {
  const receiptByLineId = new Map(receiptEntries.map((receipt) => [receipt.lineId, receipt.name]));
  const period = executiveExpensesPeriod?.value.trim() || "";
  const note = executiveExpensesNote?.value.trim() || "";
  const rows = [
    ["Dirigeant", "Période", "Date", "Type", "Précision", "Montant TTC", "TVA", "Justificatif", "Commentaire"],
    ...linesToExport.map((line) => [
      owner || "Direction Schuller",
      period,
      line.date || "",
      line.type || "",
      line.precision || "",
      String(line.amount ?? line.amountNumber ?? "").replace(".", ","),
      String(line.vat ?? line.vatNumber ?? "").replace(".", ","),
      line.receiptName || receiptByLineId.get(line.id) || "",
      note,
    ]),
  ];
  downloadCsv(`frais-dirigeants-${todayInputDate()}.csv`, rows);
}

async function sendExecutiveExpenseReportDraft() {
  if (!currentUser || currentUser.role !== "admin") return;
  syncExecutiveExpenseLinesFromDom();
  const filledLines = executiveExpenseLineItems
    .map((line, index) => ({ ...line, index, amountNumber: parseAmount(line.amount), vatNumber: parseAmount(line.vat) }))
    .filter((line) => line.date || line.type || line.precision || line.amountNumber || line.vatNumber || line.receiptFile || line.receiptDataUrl);
  if (!filledLines.length || !filledLines.some((line) => line.amountNumber > 0)) {
    executiveExpensesSendStatus.textContent = "Ajoute au moins une ligne de frais avec un montant.";
    executiveExpensesSendStatus.className = "tarif-send-status is-error";
    return;
  }
  const owner = executiveExpenseOwner?.value.trim() || "Direction Schuller";
  await saveCurrentExecutiveExpenseDraft();
  sendExecutiveExpenseReport.disabled = true;
  sendExecutiveExpenseReport.textContent = "Envoi en cours…";
  executiveExpensesSendStatus.textContent = "Préparation du tableau et des justificatifs…";
  executiveExpensesSendStatus.className = "tarif-send-status";
  let payloadLines = [];
  let receiptEntries = [];
  try {
    for (const line of filledLines) {
      const receipt = await prepareExpenseReceipt(line, line.index);
      if (receipt) receiptEntries.push({ lineId: line.id, ...receipt });
    }
    payloadLines = filledLines.map((line) => ({
      date: line.date,
      type: line.type,
      precision: line.precision,
      amount: line.amountNumber,
      vat: line.vatNumber,
      refund: line.amountNumber,
      receiptName: receiptEntries.find((receipt) => receipt.lineId === line.id)?.name || "",
    }));
    const localAdmin = isLocalAdminSession();
    const result = await postService({
      action: localAdmin ? "sendExpenseReport" : "sendExecutiveExpenseReport",
      recipient: schullerOperationsEmail,
      destinationEmail: schullerOperationsEmail,
      owner,
      period: localAdmin
        ? [owner, executiveExpensesPeriod?.value.trim()].filter(Boolean).join(" - ")
        : executiveExpensesPeriod?.value.trim() || "",
      note: localAdmin
        ? ["Frais dirigeants", executiveExpensesNote?.value.trim()].filter(Boolean).join(" - ")
        : executiveExpensesNote?.value.trim() || "",
      lines: JSON.stringify(payloadLines),
      receipts: JSON.stringify(receiptEntries.map(({ lineId, ...receipt }) => receipt)),
      draftId: activeExecutiveExpenseDraftId || "",
      skipSessionToken: localAdmin ? "1" : "",
    });
    try {
      saveSentExecutiveExpenseHistory(payloadLines, receiptEntries, owner, executiveExpensesPeriod?.value.trim() || "", executiveExpensesNote?.value.trim() || "");
    } catch (historyError) {
      console.warn("Frais dirigeants : historique non enregistre.", historyError);
    }
    resetExecutiveExpensesForm();
    if (executiveExpensesSendStatus) {
      executiveExpensesSendStatus.textContent = result.message || `Frais dirigeants envoyés à ${schullerOperationsEmail}.`;
      executiveExpensesSendStatus.className = "tarif-send-status is-success";
    }
    if (!isLocalAdminSession()) loadAdminLogs();
  } catch (error) {
    if (isLocalAdminSession() && isSessionError(error)) {
      executiveExpensesSendStatus.textContent = "Le serveur refuse encore l'envoi admin local. Le brouillon est conservé : il faut mettre le mot de passe admin à jour côté Google Script pour autoriser l'envoi.";
    } else {
      executiveExpensesSendStatus.textContent = error.message || "L'envoi des frais dirigeants a échoué.";
    }
    executiveExpensesSendStatus.className = "tarif-send-status is-error";
  } finally {
    sendExecutiveExpenseReport.disabled = false;
    sendExecutiveExpenseReport.textContent = "Envoyer les frais dirigeants";
  }
}

function quoteHistoryKey() {
  return `${quoteHistoryStorageKey}:${currentUser?.id || "default"}`;
}

function getQuoteHistory() {
  try {
    return JSON.parse(localStorage.getItem(quoteHistoryKey()) || "[]");
  } catch (error) {
    localStorage.removeItem(quoteHistoryKey());
    return [];
  }
}

function saveQuoteHistory(items) {
  localStorage.setItem(quoteHistoryKey(), JSON.stringify(Array.isArray(items) ? items : []));
}

function quoteStatusLabel(status) {
  return {
    pending: "En attente",
    relaunched: "Relancé",
    accepted: "Validé",
    refused: "Refusé",
  }[status] || "En attente";
}

function quoteStatusClass(status) {
  return {
    pending: "is-pending",
    relaunched: "is-relaunched",
    accepted: "is-accepted",
    refused: "is-refused",
  }[status] || "is-pending";
}

function addQuoteHistoryItem(client, lines, note) {
  const items = getQuoteHistory();
  const now = new Date();
  const item = {
    id: crypto.randomUUID(),
    date: now.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
    timestamp: now.toISOString(),
    status: "pending",
    clientCode: client.code || "",
    clientName: client.name || "",
    sector: client.sector || "",
    note: note || "",
    lines: lines.map((line) => ({
      ref: line.ref,
      designation: line.designation || "",
      udv: line.udv || "",
      qty: line.qty,
      comment: line.comment || "",
    })),
  };
  items.unshift(item);
  saveQuoteHistory(items.slice(0, 200));
  renderQuoteHistory();
}

function updateQuoteHistoryStatus(id, status) {
  const items = getQuoteHistory();
  const item = items.find((entry) => entry.id === id);
  if (!item) return;
  item.status = status;
  item.statusUpdatedAt = new Date().toISOString();
  saveQuoteHistory(items);
  renderQuoteHistory();
  recordActivity("Statut devis modifié", `${item.clientName} - ${quoteStatusLabel(status)}`);
}

function deleteQuoteHistoryItem(id) {
  saveQuoteHistory(getQuoteHistory().filter((item) => item.id !== id));
  renderQuoteHistory();
}

function renderQuoteHistory() {
  if (!quoteHistoryList) return;
  const query = normalize(quoteHistorySearch?.value || "");
  const items = getQuoteHistory().filter((item) => {
    if (!query) return true;
    return normalize([
      item.date,
      item.status,
      quoteStatusLabel(item.status),
      item.clientName,
      item.clientCode,
      item.sector,
      item.note,
      ...(item.lines || []).flatMap((line) => [line.ref, line.designation, line.qty, line.comment]),
    ].join(" ")).includes(query);
  });

  quoteHistoryList.innerHTML = items.length
    ? items.map((item) => {
        const refs = (item.lines || []).map((line) => `${line.ref} x${line.qty}`).join(", ");
        return `
          <article class="quote-history-item">
            <div class="quote-history-main">
              <span class="quote-status-pill ${quoteStatusClass(item.status)}">${escapeHtml(quoteStatusLabel(item.status))}</span>
              <strong>${escapeHtml(item.clientName || "Client")}${item.clientType === "prospect" ? ' <span class="quote-history-prospect">Prospect</span>' : ""}</strong>
              <small>${escapeHtml(item.date || "")} · ${escapeHtml(item.clientCode || "")} · ${escapeHtml(item.sector || "")}</small>
              <p>${escapeHtml(refs || "Aucune référence")}</p>
              ${item.note ? `<small class="quote-history-note">${escapeHtml(item.note)}</small>` : ""}
            </div>
            <div class="quote-history-actions">
              <button type="button" data-quote-status="${escapeHtml(item.id)}" data-status="pending">En attente</button>
              <button type="button" data-quote-status="${escapeHtml(item.id)}" data-status="relaunched">Relancé</button>
              <button type="button" data-quote-status="${escapeHtml(item.id)}" data-status="accepted">Validé</button>
              <button type="button" data-quote-status="${escapeHtml(item.id)}" data-status="refused">Refusé</button>
              <button class="quote-history-delete" type="button" data-quote-delete="${escapeHtml(item.id)}">×</button>
            </div>
          </article>
        `;
      }).join("")
    : '<div class="dashboard-empty">Aucune demande de devis enregistrée pour le moment.</div>';
}

async function sendQuoteRequestDraft() {
  quoteSendStatus.className = "tarif-send-status";
  const validLines = quoteLineItems
    .map((line) => {
      const ref = String(line.ref || "").trim();
      const product = findProduct(ref);
      return {
        ref,
        designation: product?.name || "",
        udv: product?.udv || "",
        qty: Math.max(1, Number(line.qty) || 1),
        comment: String(line.comment || "").trim(),
      };
    })
    .filter((line) => line.ref);

  if (!selectedQuoteClient) {
    quoteSendStatus.textContent = quoteCustomerMode === "prospect"
      ? "Saisissez au minimum le nom du prospect."
      : "Sélectionnez d’abord le client.";
    quoteSendStatus.classList.add("is-error");
    (quoteCustomerMode === "prospect" ? quoteProspectCompany : quoteClientSearch)?.focus();
    return;
  }

  if (!validLines.length) {
    quoteSendStatus.textContent = "Ajoutez au moins une référence à chiffrer.";
    quoteSendStatus.classList.add("is-error");
    quoteLines.querySelector("input")?.focus();
    return;
  }

  const refs = validLines.slice(0, 6).map((line) => `${line.ref} x${line.qty}`).join(", ");
  const more = validLines.length > 6 ? ` + ${validLines.length - 6} autre(s)` : "";
  const prospectDetails = selectedQuoteClient.isProspect
    ? [
        "PROSPECT HORS BASE CLIENTS",
        selectedQuoteClient.contact ? `Contact : ${selectedQuoteClient.contact}` : "",
        selectedQuoteClient.phone ? `Téléphone : ${selectedQuoteClient.phone}` : "",
        selectedQuoteClient.email ? `E-mail : ${selectedQuoteClient.email}` : "",
      ].filter(Boolean).join("\n")
    : "";
  const requestNote = [prospectDetails, quoteNote.value.trim()].filter(Boolean).join("\n\n");
  if (isTrainingAccount()) {
    showTrainingStatus(quoteSendStatus, "Mode formation : demande de devis validée, aucun e-mail réel envoyé.");
    addQuoteHistoryItem(selectedQuoteClient, validLines, requestNote);
    markTutorialTabDone("quote");
    return;
  }
  if (!tariffConfig.endpoint) {
    quoteSendStatus.textContent = "L’envoi doit d’abord être autorisé côté Google.";
    quoteSendStatus.classList.add("is-warning");
    return;
  }

  sendQuoteRequest.disabled = true;
  sendQuoteRequest.textContent = "Envoi en cours…";
  quoteSendStatus.textContent = "";

  try {
    await postService({
      action: "sendQuoteRequest",
      recipient: schullerCommercialRequestEmail,
      destinationEmail: schullerCommercialRequestEmail,
      client: JSON.stringify({
        code: selectedQuoteClient.code || "",
        name: selectedQuoteClient.name || "",
        sector: selectedQuoteClient.sector || "",
        address: selectedQuoteClient.billingAddress || selectedQuoteClient.deliveryAddress || "",
        zip: selectedQuoteClient.billingZip || selectedQuoteClient.deliveryZip || "",
        city: selectedQuoteClient.billingCity || selectedQuoteClient.deliveryCity || "",
        type: selectedQuoteClient.isProspect ? "prospect" : "client",
        contact: selectedQuoteClient.contact || "",
        phone: selectedQuoteClient.phone || "",
        email: selectedQuoteClient.email || "",
      }),
      lines: JSON.stringify(validLines),
      note: requestNote,
    });
    recordActivity("Demande de devis envoyée", `${selectedQuoteClient.name} - ${refs}${more} - envoyé à ${schullerCommercialRequestEmail}`);
    addQuoteHistoryItem(selectedQuoteClient, validLines, requestNote);
    quoteSendStatus.textContent = `Demande envoyée à ${schullerCommercialRequestEmail} avec le fichier Excel.`;
    quoteSendStatus.classList.add("is-success");
  } catch (error) {
    quoteSendStatus.textContent = error.message || "L’envoi n’a pas pu être effectué. Réessayez dans quelques instants.";
    quoteSendStatus.classList.add("is-error");
  } finally {
    sendQuoteRequest.disabled = false;
    sendQuoteRequest.textContent = "Envoyer la demande de devis";
  }
}

function addLine() {
  const line = {
    id: crypto.randomUUID(),
    ref: "",
    qty: 1,
  };
  lines.push(line);
  renderLines();
  return line.id;
}

function findProduct(ref) {
  const query = normalize(ref.trim());
  return products.find((product) => normalize(product.ref) === query || normalize(product.gencod) === query);
}

function defaultQuantityForProduct(product) {
  return Math.max(Number(product?.udv) || 1, 1);
}

function setLineReference(id, ref) {
  lines = lines.map((line) => {
    if (line.id !== id) {
      return line;
    }

    const product = findProduct(ref);
    const referenceChanged = normalize(line.ref) !== normalize(ref);
    return {
      ...line,
      ref,
      qty: product && referenceChanged ? defaultQuantityForProduct(product) : line.qty,
    };
  });
  const product = findProduct(ref);
  if (product) recordActivity("Référence consultée", `${product.ref} - ${product.name} - ${formatter.format(product.price)}`);
  renderLines();
  saveOrderDraft();
}

function updateLine(id, changes) {
  lines = lines.map((line) => (line.id === id ? { ...line, ...changes } : line));
  renderLines();
  saveOrderDraft();
}

function removeLine(id) {
  lines = lines.filter((line) => line.id !== id);
  if (!lines.length) {
    addLine();
    return;
  }
  renderLines();
  saveOrderDraft();
}

function focusLineRef(id) {
  requestAnimationFrame(() => {
    const row = [...orderLines.querySelectorAll("tr")].find((item) => item.dataset.lineId === id);
    const input = row?.querySelector(".ref-cell input");
    if (input) {
      input.focus();
      input.select();
    }
  });
}

function focusLineQty(id) {
  requestAnimationFrame(() => {
    const row = [...orderLines.querySelectorAll("tr")].find((item) => item.dataset.lineId === id);
    const input = row?.querySelector(".qty-cell input");
    if (input) {
      input.focus();
      input.select();
    }
  });
}

function getNextLineId(currentId) {
  const index = lines.findIndex((line) => line.id === currentId);
  const currentLine = lines[index];

  if (!currentLine || !findProduct(currentLine.ref) || Number(currentLine.qty) <= 0) {
    return null;
  }

  const nextLine = lines[index + 1];
  if (nextLine) {
    return nextLine.id;
  }

  const newLine = {
    id: crypto.randomUUID(),
    ref: "",
    qty: 1,
  };
  lines.push(newLine);
  return newLine.id;
}

function completeQuantity(id, qty) {
  lines = lines.map((line) => (line.id === id ? { ...line, qty } : line));
  const nextLineId = getNextLineId(id);
  renderLines();
  saveOrderDraft();
  if (nextLineId) {
    focusLineRef(nextLineId);
  }
}

function renderLines() {
  orderLines.innerHTML = "";

  lines.forEach((line) => {
    const product = findProduct(line.ref);
    const quantity = Math.max(Number(line.qty) || 0, 0);
    const unitPrice = product ? getOrderUnitPrice(product, quantity) : 0;
    const lineTotal = product ? unitPrice * quantity : 0;
    const row = document.createElement("tr");
    row.dataset.lineId = line.id;

    row.innerHTML = `
      <td class="ref-cell">
        <input value="${escapeHtml(line.ref)}" list="productRefs" inputmode="numeric" aria-label="Reference produit" />
      </td>
      <td class="gencod-cell">${product ? escapeHtml(product.gencod) : "-"}</td>
      <td class="name-cell ${product ? "" : "empty-product"}">${product ? escapeHtml(product.name) : "Saisir une reference"}</td>
      <td class="udv-cell">${product ? escapeHtml(product.udv || "-") : "-"}</td>
      <td class="qty-cell">
        <input value="${escapeHtml(line.qty)}" type="number" min="1" step="1" aria-label="Quantite" />
      </td>
      <td class="offre-prix-prenet order-prenet-cell" data-prenet-cell>${product ? renderClientNetPrices(selectedClient, product, quantity) : ""}</td>
      <td class="price-cell">${product ? formatter.format(unitPrice) : "-"}</td>
      <td class="line-total-cell">${product ? formatter.format(lineTotal) : "-"}</td>
      <td>
        <button class="remove-line" type="button" aria-label="Supprimer la ligne">x</button>
      </td>
    `;

    const refInput = row.querySelector("td:first-child input");
    const qtyInput = row.querySelector(".qty-cell input");
    const removeButton = row.querySelector(".remove-line");

    refInput.addEventListener("change", (event) => setLineReference(line.id, event.target.value.trim()));
    refInput.addEventListener("blur", (event) => setLineReference(line.id, event.target.value.trim()));
    refInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        setLineReference(line.id, event.target.value.trim());
        focusLineQty(line.id);
      }
    });
    // Mise a jour immediate du prix net / prix applique pendant la saisie de la quantite,
    // sans attendre la perte de focus : des qu'un palier tarifaire client est atteint, le
    // prix affiche se met a jour tout de suite.
    qtyInput.addEventListener("input", (event) => {
      const qty = Math.max(Number(event.target.value) || 0, 0);
      const currentProduct = findProduct(line.ref);
      if (!currentProduct) return;
      const livePrice = getOrderUnitPrice(currentProduct, qty, selectedClient);
      const prenetCell = row.querySelector("[data-prenet-cell]");
      const priceCell = row.querySelector(".price-cell");
      const totalCell = row.querySelector(".line-total-cell");
      if (prenetCell) prenetCell.innerHTML = renderClientNetPrices(selectedClient, currentProduct, qty);
      if (priceCell) priceCell.textContent = formatter.format(livePrice);
      if (totalCell) totalCell.textContent = formatter.format(livePrice * qty);
    });
    qtyInput.addEventListener("change", (event) => {
      completeQuantity(line.id, Number(event.target.value) || 1);
    });
    qtyInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        const qty = Number(event.target.value) || 1;
        completeQuantity(line.id, qty);
      }
    });
    qtyInput.addEventListener("blur", (event) => {
      const qty = Number(event.target.value) || 1;
      completeQuantity(line.id, qty);
    });
    removeButton.addEventListener("click", () => removeLine(line.id));

    orderLines.appendChild(row);
  });

  updateSummary();
}

function getValidLines() {
  return lines
    .map((line) => {
      const product = findProduct(line.ref);
      const qty = Math.max(Number(line.qty) || 0, 0);
      const unitPrice = getOrderUnitPrice(product, qty);
      return {
        ...line,
        product,
        qty,
        unitPrice,
        lineTotal: unitPrice * qty,
      };
    })
    .filter((line) => line.product && line.qty > 0);
}

function getTotal() {
  return getValidLines().reduce((sum, line) => sum + line.lineTotal, 0);
}

function updateSummary() {
  const validLines = getValidLines();
  summaryClient.textContent = selectedClient ? selectedClient.name : "Non selectionne";
  summaryLines.textContent = validLines.length.toString();
  summaryTotal.textContent = formatter.format(getTotal());
}

// ---- Commandes et brouillons : stockage cote serveur (Apps Script) pour etre visibles sur tous les
// appareils utilisant le meme compte, au lieu du localStorage d'origine (invisible d'un appareil a l'autre).
let ordersCache = [];
let ordersCacheLoaded = false;

function getStoredOrders() {
  return ordersCache;
}

async function loadOrdersFromServer() {
  try {
    const result = await postService({ action: "getOrders" });
    ordersCache = Array.isArray(result.orders) ? result.orders : [];
  } catch (error) {
    // Echec reseau : on garde le cache tel quel (vide au tout premier chargement). L'historique se
    // remettra a jour au prochain essai (changement d'onglet, nouvelle sauvegarde, etc.).
  }
  ordersCacheLoaded = true;
}

// Signature inchangee (recoit le tableau complet apres filtrage/ajout, comme pour le localStorage
// d'origine) pour ne pas avoir a toucher tous les appels existants : on calcule ici la difference avec
// le cache precedent et on ne synchronise vers le serveur que ce qui a reellement change, commande par
// commande, plutot que d'ecraser tout l'historique partage a chaque sauvegarde.
function saveStoredOrders(orders) {
  const previousById = new Map(ordersCache.map((order) => [order.id, order]));
  const nextIds = new Set(orders.map((order) => order.id));
  const removedIds = [...previousById.keys()].filter((id) => !nextIds.has(id));
  const addedOrChanged = orders.filter((order) => {
    const previous = previousById.get(order.id);
    return !previous || JSON.stringify(previous) !== JSON.stringify(order);
  });
  ordersCache = orders;
  addedOrChanged.forEach((order) => {
    postService({ action: "saveOrder", order: JSON.stringify(order) }).catch(() => {
      setSyncStatus("error", "Commande non synchronisee");
    });
  });
  removedIds.forEach((id) => {
    postService({ action: "deleteOrder", id }).catch(() => {});
  });
}

function deleteStoredOrder(orderId) {
  saveStoredOrders(getStoredOrders().filter((order) => order.id !== orderId));
  if (activeHistoryOrderId === orderId) activeHistoryOrderId = null;
  renderOrderHistory();
}

function clearCurrentUserOrders() {
  if (!currentUser) return;
  const visibleOrders = getVisibleStoredOrders();
  if (!visibleOrders.length) return;
  if (!confirm(`Effacer ${visibleOrders.length} commande${visibleOrders.length > 1 ? "s" : ""} de votre historique ?`)) return;
  const visibleIds = new Set(visibleOrders.map((order) => order.id));
  saveStoredOrders(getStoredOrders().filter((order) => !visibleIds.has(order.id)));
  activeHistoryOrderId = null;
  renderOrderHistory();
}

function buildOrderSnapshot({ orderNumber, orderDate, note, validLines }) {
  const isoDate = new Date().toISOString();
  return {
    id: orderNumber,
    orderNumber,
    orderDate,
    isoDate,
    dayKey: isoDate.slice(0, 10),
    recipient: schullerOperationsEmail,
    user: currentUser ? { id: currentUser.id, name: currentUser.name, sector: currentUser.sector } : null,
    client: { ...selectedClient },
    note,
    total: getTotal(),
    lines: validLines.map((line) => ({
      ref: line.product.ref,
      gencod: line.product.gencod,
      name: line.product.name,
      udv: line.product.udv || "",
      qty: line.qty,
      price: line.unitPrice,
      total: line.lineTotal,
    })),
  };
}

function storeOrder(order) {
  const orders = getStoredOrders().filter((item) => item.id !== order.id);
  orders.push(order);
  saveStoredOrders(orders);
  const refs = order.lines.slice(0, 8).map((line) => `${line.ref} x${line.qty}`).join(", ");
  const more = order.lines.length > 8 ? ` + ${order.lines.length - 8} autre(s)` : "";
  recordActivity("Commande enregistrée", `${order.orderNumber} - ${order.client.name} (${order.client.code}) - ${formatter.format(order.total)} - ${order.lines.length} ligne(s) : ${refs}${more}`);
  activeHistoryOrderId = order.id;
  renderOrderHistory();
}

function buildOrderDraftSnapshot(existingId) {
  const isoDate = new Date().toISOString();
  const id = existingId || `BROUILLON-${Date.now().toString().slice(-6)}`;
  return {
    id,
    orderNumber: id,
    status: "draft",
    orderDate: new Date().toLocaleString("fr-FR"),
    isoDate,
    dayKey: isoDate.slice(0, 10),
    recipient: schullerOperationsEmail,
    user: currentUser ? { id: currentUser.id, name: currentUser.name, sector: currentUser.sector } : null,
    client: selectedClient ? { ...selectedClient } : null,
    note: orderNote.value,
    total: getTotal(),
    lines: lines.map((line) => ({ ...line })),
  };
}

function storeOrderDraft(order) {
  const orders = getStoredOrders().filter((item) => item.id !== order.id);
  orders.push(order);
  saveStoredOrders(orders);
  recordActivity("Brouillon enregistré", `${order.orderNumber} - ${order.client?.name || "Client non défini"} - ${order.lines.length} ligne(s)`);
  activeHistoryOrderId = order.id;
  renderOrderHistory();
}

function saveOrderAsDraft() {
  if (!currentUser) return;
  const hasContent = selectedClient || orderNote.value.trim() || lines.some((line) => line.ref || Number(line.qty) !== 1);
  if (!hasContent) {
    alert("Rien à enregistrer : sélectionnez un client, ajoutez une ligne ou une note.");
    return;
  }
  const snapshot = buildOrderDraftSnapshot(currentOrderDraftId);
  currentOrderDraftId = snapshot.id;
  storeOrderDraft(snapshot);
  setSyncStatus("local", "Brouillon enregistré dans l'historique");
}

function loadOrderDraftIntoForm(order) {
  currentOrderDraftId = order.id;
  if (order.client && order.client.code) {
    selectClient(order.client);
  } else {
    clearSelectedClient();
  }
  orderNote.value = order.note || "";
  lines = Array.isArray(order.lines) && order.lines.length
    ? order.lines.map((line) => ({ id: line.id || crypto.randomUUID(), ref: line.ref || "", qty: line.qty ?? 1 }))
    : [{ id: crypto.randomUUID(), ref: "", qty: 1 }];
  renderLines();
  updateSummary();
  activeHistoryOrderId = order.id;
  renderOrderHistory();
  setSyncStatus("local", "Brouillon repris pour modification");
}

function renderDraftDetail(order, container) {
  container.innerHTML = `
    <div class="history-detail-header">
      <div>
        <p class="step">${escapeHtml(order.orderDate)}</p>
        <h3><span class="draft-badge">Brouillon</span>${escapeHtml(order.orderNumber)}</h3>
      </div>
      <strong>${formatter.format(order.total)}</strong>
    </div>
    <div class="history-detail-box">
      <strong>${escapeHtml(order.client?.name || "Aucun client sélectionné")}</strong>
      ${order.client?.code ? `<span>${escapeHtml(order.client.code)}</span>` : ""}
    </div>
    <p class="helper-text">Cliquez sur ce brouillon dans la liste pour le reprendre et continuer la saisie.</p>
    ${order.note ? `<div class="history-detail-box"><strong>Note</strong><span>${escapeHtml(order.note)}</span></div>` : ""}
  `;
}

function formatStoredDate(dayKey) {
  const [year, month, day] = dayKey.split("-");
  return `${day}/${month}/${year}`;
}

function getVisibleStoredOrders() {
  const orders = getStoredOrders();
  if (!currentUser) {
    return [];
  }

  return orders
    .filter((order) => order.user?.id === currentUser.id)
    .sort((a, b) => b.isoDate.localeCompare(a.isoDate));
}

function renderOrderHistory() {
  const orders = getVisibleStoredOrders();
  historyCount.textContent = `${orders.length} commande${orders.length > 1 ? "s" : ""}`;
  historyList.innerHTML = "";

  if (!orders.length) {
    historyList.innerHTML = '<div class="history-day">Aucune commande enregistrée</div>';
    historyDetail.innerHTML = "<span>Les commandes générées apparaîtront ici.</span>";
    return;
  }

  let currentDay = "";
  orders.forEach((order) => {
    if (order.dayKey !== currentDay) {
      currentDay = order.dayKey;
      const day = document.createElement("div");
      day.className = "history-day";
      day.textContent = formatStoredDate(order.dayKey);
      historyList.appendChild(day);
    }

    const isDraft = order.status === "draft";
    const button = document.createElement("button");
    button.type = "button";
    button.className = `history-item${order.id === activeHistoryOrderId ? " is-active" : ""}${isDraft ? " is-draft" : ""}`;
    button.innerHTML = `
      <span>
        <strong>${isDraft ? '<span class="draft-badge">Brouillon</span>' : ""}${escapeHtml(order.client?.name || "Client non défini")}</strong>
        <small>${escapeHtml(order.orderNumber)} - ${escapeHtml(order.lines.length)} ligne${order.lines.length > 1 ? "s" : ""}</small>
      </span>
      <span class="history-item-total">${formatter.format(order.total)}</span>
      <span class="history-delete" title="Effacer cette commande">×</span>
    `;
    button.addEventListener("click", () => {
      if (isDraft) {
        loadOrderDraftIntoForm(order);
        return;
      }
      activeHistoryOrderId = order.id;
      renderOrderHistory();
      renderOrderDetail(order);
    });
    button.querySelector(".history-delete").addEventListener("click", (event) => {
      event.stopPropagation();
      deleteStoredOrder(order.id);
    });
    historyList.appendChild(button);
  });

  const activeOrder = orders.find((order) => order.id === activeHistoryOrderId) || orders[0];
  activeHistoryOrderId = activeOrder.id;
  if (activeOrder.status === "draft") {
    renderDraftDetail(activeOrder, historyDetail);
  } else {
    renderOrderDetail(activeOrder);
  }
}

function renderOrderDetail(order) {
  historyDetail.innerHTML = `
    <div class="history-detail-header">
      <div>
        <p class="step">${escapeHtml(order.orderDate)}</p>
        <h3>${escapeHtml(order.orderNumber)}</h3>
      </div>
      <strong>${formatter.format(order.total)}</strong>
    </div>
    <div class="history-detail-grid">
      <div class="history-detail-box">
        <strong>${escapeHtml(order.client.name)}</strong>
        <span>${escapeHtml(order.client.code)}</span>
        <span>${escapeHtml(order.client.sector)}</span>
        <span>${escapeHtml(order.client.phone)} - ${escapeHtml(order.client.email)}</span>
      </div>
      <div class="history-detail-box">
        <strong>Livraison</strong>
        <span>${escapeHtml(order.client.deliveryAddress)}</span>
        <span>${escapeHtml(order.client.deliveryZip)} ${escapeHtml(order.client.deliveryCity)}</span>
      </div>
      <div class="history-detail-box">
        <strong>Destinataire commande</strong>
        <span>${escapeHtml(order.recipient || schullerOperationsEmail)}</span>
      </div>
    </div>
    <table class="history-table">
      <thead>
        <tr>
          <th>Réf.</th>
          <th>Désignation</th>
          <th>Qté</th>
          <th>Prix U.</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${order.lines
          .map(
            (line) => `
              <tr>
                <td>${escapeHtml(line.ref)}</td>
                <td>${escapeHtml(line.name)}</td>
                <td>${escapeHtml(line.qty)}</td>
                <td>${formatter.format(line.price)}</td>
                <td>${formatter.format(line.total)}</td>
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
    ${order.note ? `<div class="history-detail-box"><strong>Note</strong><span>${escapeHtml(order.note)}</span></div>` : ""}
  `;
}

// ---- Saisie de commande admin (tous clients de la societe) ----

function renderAdminOrderClientSuggestions(query) {
  const cleanQuery = normalize(query.trim());
  adminOrderClientSuggestions.innerHTML = "";

  if (!cleanQuery) {
    resetAdminOrder();
    adminOrderClientSuggestions.classList.remove("is-open");
    return;
  }

  const matches = allClients
    .filter((client) => {
      const searchable = [
        client.code,
        client.name,
        client.billingCity,
        client.billingZip,
        client.deliveryCity,
        client.deliveryZip,
        client.sector,
      ].join(" ");
      return normalize(searchable).includes(cleanQuery);
    })
    .slice(0, 10);

  if (!matches.length) {
    adminOrderClientSuggestions.classList.remove("is-open");
    return;
  }

  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectAdminOrderClient(client));
    adminOrderClientSuggestions.appendChild(button);
  });

  adminOrderClientSuggestions.classList.add("is-open");
}

function selectAdminOrderClient(client) {
  adminOrderSelectedClient = client;
  adminOrderClientSearch.value = client.name;
  adminOrderClientSuggestions.classList.remove("is-open");
  recordActivity("Client sélectionné (commande admin)", `${client.name} (${client.code}) - ${client.sector}`);
  adminOrderClientStatus.textContent = "Client selectionne";
  adminOrderClientStatus.classList.add("is-ready");
  adminOrderSelectedClientBox.innerHTML = `
    <strong>${escapeHtml(client.name)}</strong>
    <span>${escapeHtml(client.code)}</span>
    <span>Facturation : ${escapeHtml(client.billingAddress)}</span>
    <span>${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)}</span>
    <span>Livraison : ${escapeHtml(client.deliveryAddress)}</span>
    <span>${escapeHtml(client.deliveryZip)} ${escapeHtml(client.deliveryCity)}</span>
    <span>${escapeHtml(client.sector)}</span>
    <span>${escapeHtml(client.phone)} - ${escapeHtml(client.email)}</span>
  `;
  updateAdminOrderSummary();
}

function resetAdminOrder() {
  adminOrderSelectedClient = null;
  adminOrderLineItems = [];
  if (adminOrderClientSearch) adminOrderClientSearch.value = "";
  if (adminOrderNote) adminOrderNote.value = "";
  if (adminOrderClientStatus) {
    adminOrderClientStatus.textContent = "Client non selectionne";
    adminOrderClientStatus.classList.remove("is-ready");
  }
  if (adminOrderSelectedClientBox) adminOrderSelectedClientBox.innerHTML = "<span>Aucun client choisi pour le moment.</span>";
  addAdminOrderLine();
  updateAdminOrderSummary();
  currentAdminOrderDraftId = null;
}

function clearAdminOrderClientForSearch(query) {
  adminOrderSelectedClient = null;
  adminOrderLineItems = [];
  adminOrderClientSearch.value = query;
  adminOrderClientStatus.textContent = "Cliquez sur un client dans la liste";
  adminOrderClientStatus.classList.remove("is-ready");
  adminOrderSelectedClientBox.innerHTML = "<span>Saisissez un nom, puis cliquez sur le client souhaité.</span>";
  addAdminOrderLine();
  updateAdminOrderSummary();
}

function handleAdminOrderClientSearchInput(value) {
  if (adminOrderSelectedClient && normalize(value) !== normalize(adminOrderSelectedClient.name)) {
    clearAdminOrderClientForSearch(value);
  }
  renderAdminOrderClientSuggestions(value);
}

function addAdminOrderLine() {
  const line = { id: crypto.randomUUID(), ref: "", qty: 1, price: null };
  adminOrderLineItems.push(line);
  renderAdminOrderLines();
  return line.id;
}

function setAdminOrderLineReference(id, ref) {
  adminOrderLineItems = adminOrderLineItems.map((line) => {
    if (line.id !== id) return line;
    const product = findProduct(ref);
    const referenceChanged = normalize(line.ref) !== normalize(ref);
    return {
      ...line,
      ref,
      qty: product && referenceChanged ? defaultQuantityForProduct(product) : line.qty,
      price: product && referenceChanged ? null : line.price,
    };
  });
  const product = findProduct(ref);
  if (product) recordActivity("Référence consultée (commande admin)", `${product.ref} - ${product.name} - ${formatter.format(product.price)}`);
  renderAdminOrderLines();
}

// Prix de vente saisi manuellement sur la ligne (surcharge le prix calcule automatiquement
// tarif/prenet), pour permettre a l'admin d'ajuster son offre au cas par cas. Une valeur vide
// ou non numerique revient au prix calcule automatiquement.
function getAdminOrderLineUnitPrice(line, product, qty) {
  const override = line?.price;
  if (override !== null && override !== undefined && String(override).trim() !== "" && isFinite(Number(override))) {
    return Number(override);
  }
  return product ? getOrderUnitPrice(product, qty, adminOrderSelectedClient) : 0;
}

function updateAdminOrderLinePrice(id, rawValue) {
  const line = adminOrderLineItems.find((item) => item.id === id);
  if (!line) return;
  line.price = rawValue;
  const row = [...adminOrderLinesBody.querySelectorAll("tr")].find((item) => item.dataset.lineId === id);
  if (row) {
    const product = findProduct(line.ref);
    const quantity = Math.max(Number(line.qty) || 0, 0);
    const unitPrice = getAdminOrderLineUnitPrice(line, product, quantity);
    const purchasePrice = getOffrePrixPurchasePrice(line.ref);
    const margin = purchasePrice != null && unitPrice > 0 ? 1 - (purchasePrice / unitPrice) : null;
    const amount = product ? unitPrice * quantity : 0;
    const marginCell = row.querySelector("[data-admin-order-margin]");
    const totalCell = row.querySelector(".line-total-cell");
    if (marginCell) {
      marginCell.textContent = margin == null ? "-" : `${(margin * 100).toFixed(1).replace(".", ",")}%`;
      marginCell.classList.toggle("is-low", margin != null && margin < 0.3);
    }
    if (totalCell) totalCell.textContent = product ? formatter.format(amount) : "-";
  }
  updateAdminOrderSummary();
}

function completeAdminOrderPrice(id) {
  renderAdminOrderLines();
  const nextLineId = getNextAdminOrderLineId(id);
  if (nextLineId) focusAdminOrderLineRef(nextLineId);
}

function removeAdminOrderLine(id) {
  adminOrderLineItems = adminOrderLineItems.filter((line) => line.id !== id);
  if (!adminOrderLineItems.length) {
    addAdminOrderLine();
    return;
  }
  renderAdminOrderLines();
}

function focusAdminOrderLineRef(id) {
  requestAnimationFrame(() => {
    const row = [...adminOrderLinesBody.querySelectorAll("tr")].find((item) => item.dataset.lineId === id);
    const input = row?.querySelector(".ref-cell input");
    if (input) {
      input.focus();
      input.select();
    }
  });
}

function focusAdminOrderLineQty(id) {
  requestAnimationFrame(() => {
    const row = [...adminOrderLinesBody.querySelectorAll("tr")].find((item) => item.dataset.lineId === id);
    const input = row?.querySelector(".qty-cell input");
    if (input) {
      input.focus();
      input.select();
    }
  });
}

function getNextAdminOrderLineId(currentId) {
  const index = adminOrderLineItems.findIndex((line) => line.id === currentId);
  const currentLine = adminOrderLineItems[index];
  if (!currentLine || !findProduct(currentLine.ref) || Number(currentLine.qty) <= 0) {
    return null;
  }
  const nextLine = adminOrderLineItems[index + 1];
  if (nextLine) return nextLine.id;
  const newLine = { id: crypto.randomUUID(), ref: "", qty: 1 };
  adminOrderLineItems.push(newLine);
  return newLine.id;
}

function completeAdminOrderQuantity(id, qty) {
  adminOrderLineItems = adminOrderLineItems.map((line) => (line.id === id ? { ...line, qty } : line));
  const nextLineId = getNextAdminOrderLineId(id);
  renderAdminOrderLines();
  if (nextLineId) focusAdminOrderLineRef(nextLineId);
}

function renderAdminOrderLines() {
  if (!adminOrderLinesBody) return;
  adminOrderLinesBody.innerHTML = "";

  adminOrderLineItems.forEach((line) => {
    const product = findProduct(line.ref);
    const quantity = Math.max(Number(line.qty) || 0, 0);
    const unitPrice = getAdminOrderLineUnitPrice(line, product, quantity);
    const lineTotal = product ? unitPrice * quantity : 0;
    const purchasePrice = getOffrePrixPurchasePrice(line.ref);
    const margin = purchasePrice != null && unitPrice > 0 ? 1 - (purchasePrice / unitPrice) : null;
    const row = document.createElement("tr");
    row.dataset.lineId = line.id;

    row.innerHTML = `
      <td class="ref-cell">
        <input value="${escapeHtml(line.ref)}" list="productRefs" inputmode="numeric" aria-label="Reference produit" />
      </td>
      <td class="gencod-cell">${product ? escapeHtml(product.gencod) : "-"}</td>
      <td class="name-cell ${product ? "" : "empty-product"}">${product ? escapeHtml(product.name) : "Saisir une reference"}</td>
      <td class="udv-cell">${product ? escapeHtml(product.udv || "-") : "-"}</td>
      <td class="qty-cell">
        <input value="${escapeHtml(line.qty)}" type="number" min="1" step="1" aria-label="Quantite" />
      </td>
      <td class="offre-prix-prenet order-prenet-cell" data-prenet-cell>${product ? renderClientNetPrices(adminOrderSelectedClient, product, quantity) : ""}</td>
      <td class="numeric admin-order-purchase">${purchasePrice == null ? "-" : formatter.format(purchasePrice)}</td>
      <td class="price-cell">
        <input value="${product ? unitPrice.toFixed(2) : ""}" type="text" inputmode="decimal" aria-label="Prix de vente" ${product ? "" : "disabled"} />
      </td>
      <td class="numeric admin-order-margin${margin != null && margin < 0.3 ? " is-low" : ""}" data-admin-order-margin>${margin == null ? "-" : `${(margin * 100).toFixed(1).replace(".", ",")}%`}</td>
      <td class="line-total-cell">${product ? formatter.format(lineTotal) : "-"}</td>
      <td>
        <button class="remove-line" type="button" aria-label="Supprimer la ligne">x</button>
      </td>
    `;

    const refInput = row.querySelector("td:first-child input");
    const qtyInput = row.querySelector(".qty-cell input");
    const priceInput = row.querySelector(".price-cell input");
    const removeButton = row.querySelector(".remove-line");

    // Mise a jour immediate du palier de prix net et, si l'admin n'a pas surcharge le prix
    // de vente a la main, du prix applique et de la marge, pendant la saisie de la quantite.
    qtyInput.addEventListener("input", (event) => {
      const qty = Math.max(Number(event.target.value) || 0, 0);
      const currentProduct = findProduct(line.ref);
      if (!currentProduct) return;
      const prenetCell = row.querySelector("[data-prenet-cell]");
      if (prenetCell) prenetCell.innerHTML = renderClientNetPrices(adminOrderSelectedClient, currentProduct, qty);
      const hasManualPrice = line.price !== null && line.price !== undefined && String(line.price).trim() !== "";
      if (!hasManualPrice) {
        const livePrice = getAdminOrderLineUnitPrice(line, currentProduct, qty);
        const purchasePriceLive = getOffrePrixPurchasePrice(line.ref);
        const marginLive = purchasePriceLive != null && livePrice > 0 ? 1 - (purchasePriceLive / livePrice) : null;
        if (priceInput) priceInput.value = livePrice.toFixed(2);
        const marginCell = row.querySelector("[data-admin-order-margin]");
        const totalCell = row.querySelector(".line-total-cell");
        if (marginCell) {
          marginCell.textContent = marginLive == null ? "-" : `${(marginLive * 100).toFixed(1).replace(".", ",")}%`;
          marginCell.classList.toggle("is-low", marginLive != null && marginLive < 0.3);
        }
        if (totalCell) totalCell.textContent = formatter.format(livePrice * qty);
      }
    });

    refInput.addEventListener("input", (event) => {
      const value = event.target.value;
      // Des qu'une reference tapee correspond exactement a un article, on l'applique et on
      // avance directement le focus sur la quantite : plus besoin d'appuyer sur Tab.
      if (findProduct(value)) {
        setAdminOrderLineReference(line.id, value.trim());
        focusAdminOrderLineQty(line.id);
      }
    });
    refInput.addEventListener("change", (event) => setAdminOrderLineReference(line.id, event.target.value.trim()));
    refInput.addEventListener("blur", (event) => setAdminOrderLineReference(line.id, event.target.value.trim()));
    refInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        setAdminOrderLineReference(line.id, event.target.value.trim());
        focusAdminOrderLineQty(line.id);
      }
    });
    qtyInput.addEventListener("change", (event) => completeAdminOrderQuantity(line.id, Number(event.target.value) || 1));
    qtyInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        completeAdminOrderQuantity(line.id, Number(event.target.value) || 1);
      }
    });
    qtyInput.addEventListener("blur", (event) => completeAdminOrderQuantity(line.id, Number(event.target.value) || 1));
    if (priceInput) {
      priceInput.addEventListener("input", (event) => updateAdminOrderLinePrice(line.id, event.target.value));
      priceInput.addEventListener("blur", () => renderAdminOrderLines());
      priceInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          completeAdminOrderPrice(line.id);
        }
      });
    }
    removeButton.addEventListener("click", () => removeAdminOrderLine(line.id));

    adminOrderLinesBody.appendChild(row);
  });

  updateAdminOrderSummary();
}

function getAdminOrderValidLines() {
  return adminOrderLineItems
    .map((line) => {
      const product = findProduct(line.ref);
      const qty = Math.max(Number(line.qty) || 0, 0);
      const unitPrice = getAdminOrderLineUnitPrice(line, product, qty);
      return { ...line, product, qty, unitPrice, lineTotal: unitPrice * qty };
    })
    .filter((line) => line.product && line.qty > 0);
}

function getAdminOrderTotal() {
  return getAdminOrderValidLines().reduce((sum, line) => sum + line.lineTotal, 0);
}

function updateAdminOrderSummary() {
  if (!adminOrderSummaryClient) return;
  const validLines = getAdminOrderValidLines();
  adminOrderSummaryClient.textContent = adminOrderSelectedClient ? adminOrderSelectedClient.name : "Non selectionne";
  adminOrderSummaryLines.textContent = validLines.length.toString();
  adminOrderSummaryTotal.textContent = formatter.format(getAdminOrderTotal());
}

function buildAdminOrderSnapshot({ orderNumber, orderDate, note, validLines }) {
  const isoDate = new Date().toISOString();
  return {
    id: orderNumber,
    orderNumber,
    orderDate,
    isoDate,
    dayKey: isoDate.slice(0, 10),
    recipient: schullerOperationsEmail,
    user: currentUser ? { id: currentUser.id, name: currentUser.name, sector: currentUser.sector } : null,
    client: { ...adminOrderSelectedClient },
    note,
    total: getAdminOrderTotal(),
    lines: validLines.map((line) => ({
      ref: line.product.ref,
      gencod: line.product.gencod,
      name: line.product.name,
      udv: line.product.udv || "",
      qty: line.qty,
      price: line.unitPrice,
      total: line.lineTotal,
    })),
  };
}

function storeAdminOrder(order) {
  const orders = getStoredOrders().filter((item) => item.id !== order.id);
  orders.push(order);
  saveStoredOrders(orders);
  const refs = order.lines.slice(0, 8).map((line) => `${line.ref} x${line.qty}`).join(", ");
  const more = order.lines.length > 8 ? ` + ${order.lines.length - 8} autre(s)` : "";
  recordActivity("Commande enregistrée (admin)", `${order.orderNumber} - ${order.client.name} (${order.client.code}) - ${formatter.format(order.total)} - ${order.lines.length} ligne(s) : ${refs}${more}`);
  activeAdminHistoryOrderId = order.id;
  renderAdminOrderHistory();
}

function buildAdminOrderDraftSnapshot(existingId) {
  const isoDate = new Date().toISOString();
  const id = existingId || `BROUILLON-${Date.now().toString().slice(-6)}`;
  return {
    id,
    orderNumber: id,
    status: "draft",
    orderDate: new Date().toLocaleString("fr-FR"),
    isoDate,
    dayKey: isoDate.slice(0, 10),
    recipient: schullerOperationsEmail,
    user: currentUser ? { id: currentUser.id, name: currentUser.name, sector: currentUser.sector } : null,
    client: adminOrderSelectedClient ? { ...adminOrderSelectedClient } : null,
    note: adminOrderNote.value,
    total: getAdminOrderTotal(),
    lines: adminOrderLineItems.map((line) => ({ ...line })),
  };
}

function storeAdminOrderDraft(order) {
  const orders = getStoredOrders().filter((item) => item.id !== order.id);
  orders.push(order);
  saveStoredOrders(orders);
  recordActivity("Brouillon enregistré (admin)", `${order.orderNumber} - ${order.client?.name || "Client non défini"} - ${order.lines.length} ligne(s)`);
  activeAdminHistoryOrderId = order.id;
  renderAdminOrderHistory();
}

function saveAdminOrderAsDraft() {
  if (!currentUser) return;
  const hasContent = adminOrderSelectedClient || adminOrderNote.value.trim() || adminOrderLineItems.some((line) => line.ref || Number(line.qty) !== 1);
  if (!hasContent) {
    alert("Rien à enregistrer : sélectionnez un client, ajoutez une ligne ou une note.");
    return;
  }
  const snapshot = buildAdminOrderDraftSnapshot(currentAdminOrderDraftId);
  currentAdminOrderDraftId = snapshot.id;
  storeAdminOrderDraft(snapshot);
  setSyncStatus("local", "Brouillon enregistré dans l'historique");
}

function loadAdminOrderDraftIntoForm(order) {
  if (order.client && order.client.code) {
    selectAdminOrderClient(order.client);
  } else {
    resetAdminOrder();
  }
  currentAdminOrderDraftId = order.id;
  adminOrderNote.value = order.note || "";
  adminOrderLineItems = Array.isArray(order.lines) && order.lines.length
    ? order.lines.map((line) => ({ id: line.id || crypto.randomUUID(), ref: line.ref || "", qty: line.qty ?? 1 }))
    : [{ id: crypto.randomUUID(), ref: "", qty: 1 }];
  renderAdminOrderLines();
  updateAdminOrderSummary();
  activeAdminHistoryOrderId = order.id;
  renderAdminOrderHistory();
  setSyncStatus("local", "Brouillon repris pour modification");
}

function deleteAdminStoredOrder(orderId) {
  saveStoredOrders(getStoredOrders().filter((order) => order.id !== orderId));
  if (activeAdminHistoryOrderId === orderId) activeAdminHistoryOrderId = null;
  renderAdminOrderHistory();
}

function clearCurrentUserAdminOrders() {
  if (!currentUser) return;
  const visibleOrders = getVisibleStoredOrders();
  if (!visibleOrders.length) return;
  if (!confirm(`Effacer ${visibleOrders.length} commande${visibleOrders.length > 1 ? "s" : ""} de votre historique ?`)) return;
  const visibleIds = new Set(visibleOrders.map((order) => order.id));
  saveStoredOrders(getStoredOrders().filter((order) => !visibleIds.has(order.id)));
  activeAdminHistoryOrderId = null;
  renderAdminOrderHistory();
}

function renderAdminOrderHistory() {
  if (!adminOrderHistoryList) return;
  const orders = getVisibleStoredOrders();
  adminOrderHistoryCount.textContent = `${orders.length} commande${orders.length > 1 ? "s" : ""}`;
  adminOrderHistoryList.innerHTML = "";

  if (!orders.length) {
    adminOrderHistoryList.innerHTML = '<div class="history-day">Aucune commande enregistrée</div>';
    adminOrderHistoryDetail.innerHTML = "<span>Les commandes générées apparaîtront ici.</span>";
    return;
  }

  let currentDay = "";
  orders.forEach((order) => {
    if (order.dayKey !== currentDay) {
      currentDay = order.dayKey;
      const day = document.createElement("div");
      day.className = "history-day";
      day.textContent = formatStoredDate(order.dayKey);
      adminOrderHistoryList.appendChild(day);
    }

    const isDraft = order.status === "draft";
    const button = document.createElement("button");
    button.type = "button";
    button.className = `history-item${order.id === activeAdminHistoryOrderId ? " is-active" : ""}${isDraft ? " is-draft" : ""}`;
    button.innerHTML = `
      <span>
        <strong>${isDraft ? '<span class="draft-badge">Brouillon</span>' : ""}${escapeHtml(order.client?.name || "Client non défini")}</strong>
        <small>${escapeHtml(order.orderNumber)} - ${escapeHtml(order.lines.length)} ligne${order.lines.length > 1 ? "s" : ""}</small>
      </span>
      <span class="history-item-total">${formatter.format(order.total)}</span>
      <span class="history-delete" title="Effacer cette commande">×</span>
    `;
    button.addEventListener("click", () => {
      if (isDraft) {
        loadAdminOrderDraftIntoForm(order);
        return;
      }
      activeAdminHistoryOrderId = order.id;
      renderAdminOrderHistory();
      renderAdminOrderDetail(order);
    });
    button.querySelector(".history-delete").addEventListener("click", (event) => {
      event.stopPropagation();
      deleteAdminStoredOrder(order.id);
    });
    adminOrderHistoryList.appendChild(button);
  });

  const activeOrder = orders.find((order) => order.id === activeAdminHistoryOrderId) || orders[0];
  activeAdminHistoryOrderId = activeOrder.id;
  if (activeOrder.status === "draft") {
    renderDraftDetail(activeOrder, adminOrderHistoryDetail);
  } else {
    renderAdminOrderDetail(activeOrder);
  }
}

function renderAdminOrderDetail(order) {
  adminOrderHistoryDetail.innerHTML = `
    <div class="history-detail-header">
      <div>
        <p class="step">${escapeHtml(order.orderDate)}</p>
        <h3>${escapeHtml(order.orderNumber)}</h3>
      </div>
      <strong>${formatter.format(order.total)}</strong>
    </div>
    <div class="history-detail-grid">
      <div class="history-detail-box">
        <strong>${escapeHtml(order.client.name)}</strong>
        <span>${escapeHtml(order.client.code)}</span>
        <span>${escapeHtml(order.client.sector)}</span>
        <span>${escapeHtml(order.client.phone)} - ${escapeHtml(order.client.email)}</span>
      </div>
      <div class="history-detail-box">
        <strong>Livraison</strong>
        <span>${escapeHtml(order.client.deliveryAddress)}</span>
        <span>${escapeHtml(order.client.deliveryZip)} ${escapeHtml(order.client.deliveryCity)}</span>
      </div>
      <div class="history-detail-box">
        <strong>Destinataire commande</strong>
        <span>${escapeHtml(order.recipient || schullerOperationsEmail)}</span>
      </div>
    </div>
    <table class="history-table">
      <thead>
        <tr>
          <th>Réf.</th>
          <th>Désignation</th>
          <th>Qté</th>
          <th>Prix U.</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${order.lines
          .map(
            (line) => `
              <tr>
                <td>${escapeHtml(line.ref)}</td>
                <td>${escapeHtml(line.name)}</td>
                <td>${escapeHtml(line.qty)}</td>
                <td>${formatter.format(line.price)}</td>
                <td>${formatter.format(line.total)}</td>
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
    ${order.note ? `<div class="history-detail-box"><strong>Note</strong><span>${escapeHtml(order.note)}</span></div>` : ""}
  `;
}

function previewAdminOrderFiles() {
  const validLines = getAdminOrderValidLines();
  if (!adminOrderSelectedClient) {
    alert("Selectionne d'abord un client.");
    adminOrderClientSearch?.focus();
    return;
  }
  if (!validLines.length) {
    alert("Ajoute au moins un produit valide.");
    return;
  }
  const orderDate = new Date().toLocaleDateString("fr-FR");
  const orderNumber = `APERCU-${Date.now().toString().slice(-6)}`;
  const note = adminOrderNote.value.trim();
  const pdfBlob = createPdfBlob({ orderNumber, orderDate, validLines, note, client: adminOrderSelectedClient });
  previewPdfBlob(pdfBlob);
}

async function generateAdminOrderFiles() {
  const validLines = getAdminOrderValidLines();
  const orderSendButton = adminOrderSend;

  if (!adminOrderSelectedClient) {
    alert("Selectionne d'abord un client.");
    adminOrderClientSearch?.focus();
    return;
  }

  if (!validLines.length) {
    alert("Ajoute au moins un produit valide.");
    return;
  }

  const orderDate = new Date().toLocaleDateString("fr-FR");
  const orderNumber = `CMD-${Date.now().toString().slice(-6)}`;
  const note = adminOrderNote.value.trim();
  const safeClientCode = adminOrderSelectedClient.code.replace(/[^a-z0-9_-]/gi, "_");
  const baseName = `${orderNumber}_${safeClientCode}`;
  const orderSnapshot = buildAdminOrderSnapshot({ orderNumber, orderDate, note, validLines });
  const draftIdToClear = currentAdminOrderDraftId;

  const pdfBlob = createPdfBlob({ orderNumber, orderDate, validLines, note, client: adminOrderSelectedClient });
  const csvName = `${baseName}_ERP_REFERENCES.csv`;
  const pdfName = `${baseName}_COMMANDE_COMPLETE.pdf`;
  const csvText = `\uFEFF${buildErpCsvRows(validLines).join("\r\n")}`;

  storeAdminOrder(orderSnapshot);
  if (draftIdToClear) deleteAdminStoredOrder(draftIdToClear);
  currentAdminOrderDraftId = null;
  if (orderSendButton) {
    orderSendButton.disabled = true;
    orderSendButton.textContent = "Envoi en cours…";
  }

  try {
    await postService({
      action: "sendOrderFiles",
      recipient: schullerOperationsEmail,
      destinationEmail: schullerOperationsEmail,
      order: JSON.stringify(orderSnapshot),
      csvName,
      csvContent: csvText,
      pdfName,
      pdfBase64: await blobToBase64(pdfBlob),
      timeoutMs: 60000,
    });
    recordActivity("Commande envoyée (admin)", `${orderNumber} - destinataire ${schullerOperationsEmail}`);
    alert(`Commande envoyée à ${schullerOperationsEmail}.`);
  } catch (error) {
    downloadErpCsv(csvName, buildErpCsvRows(validLines));
    downloadBlob(pdfName, pdfBlob);
    recordActivity("Commande prête à envoyer (admin)", `${orderNumber} - destinataire ${schullerOperationsEmail}`);
    alert(`Envoi automatique indisponible : les fichiers ont été téléchargés. Envoyez-les à ${schullerOperationsEmail}.`);
  } finally {
    if (orderSendButton) {
      orderSendButton.disabled = false;
      orderSendButton.textContent = "Envoyer la commande";
    }
  }
  setSyncStatus("ready", "Commande prête");
}

function todayInputDate() {
  return new Date().toISOString().slice(0, 10);
}

function getStoredNotes() {
  try {
    return JSON.parse(localStorage.getItem("schullerClientNotes") || "[]");
  } catch {
    return [];
  }
}

function saveStoredNotes(notes, options = {}) {
  const previous = getStoredNotes();
  localStorage.setItem("schullerClientNotes", JSON.stringify(notes));
  if (options.skipSync || !currentUser || isTrainingAccount()) return;
  // Suppressions a transmettre au serveur (notes de ce commercial disparues).
  const keptIds = new Set(notes.map((note) => note.id));
  previous
    .filter((note) => note.userId === currentUser.id && note.id && !keptIds.has(note.id))
    .forEach((note) => clientNotesPendingDeleted.add(note.id));
  scheduleClientNotesSync();
}

// Notes clients partagees entre la tablette, le telephone et le PC du
// commercial (Firebase). Le navigateur garde une copie pour le hors-ligne.
const clientNotesPendingDeleted = new Set();
let clientNotesSyncTimer = null;
let clientNotesSyncInFlight = false;

function scheduleClientNotesSync() {
  clearTimeout(clientNotesSyncTimer);
  clientNotesSyncTimer = setTimeout(pushClientNotesToServer, 1200);
}

function applyServerClientNotes(serverNotes, serverDeleted) {
  if (!currentUser) return;
  const deleted = new Set(serverDeleted || []);
  const local = getStoredNotes();
  const others = local.filter((note) => note.userId !== currentUser.id);
  const mine = new Map();
  [...local.filter((note) => note.userId === currentUser.id), ...(serverNotes || [])].forEach((note) => {
    if (!note?.id || deleted.has(note.id)) return;
    const current = mine.get(note.id);
    const stamp = String(note.updatedAt || note.createdAt || "");
    if (!current || stamp >= String(current.updatedAt || current.createdAt || "")) mine.set(note.id, note);
  });
  saveStoredNotes([...others, ...mine.values()], { skipSync: true });
}

async function pushClientNotesToServer() {
  if (!currentUser || isTrainingAccount() || clientNotesSyncInFlight) return;
  clientNotesSyncInFlight = true;
  const deleted = [...clientNotesPendingDeleted];
  try {
    const result = await postService({
      action: "saveClientNotes",
      notes: JSON.stringify(getStoredNotes().filter((note) => note.userId === currentUser.id)),
      deleted: JSON.stringify(deleted),
      background: true,
    });
    deleted.forEach((id) => clientNotesPendingDeleted.delete(id));
    applyServerClientNotes(result.notes, result.deleted);
  } catch (error) {
    console.warn("Notes clients : synchronisation reportee.", error);
  } finally {
    clientNotesSyncInFlight = false;
  }
}

async function syncClientNotesFromServer() {
  if (!currentUser || currentUser.role === "admin" || isTrainingAccount()) return;
  try {
    const result = await postService({ action: "getClientNotes", background: true });
    applyServerClientNotes(result.notes, result.deleted);
    // Envoie les notes qui n'existaient que sur cet appareil.
    await pushClientNotesToServer();
    updateReminderBadge();
    if (!notesView?.classList.contains("is-hidden")) refreshNotesHistoryFromCurrentMode();
  } catch (error) {
    console.warn("Notes clients : serveur indisponible, copie locale utilisee.", error);
  }
}

function getVisibleVisitNotes() {
  if (!currentUser) return [];
  const allowedCodes = new Set(visibleClients.map((client) => client.code));
  return getStoredNotes()
    .filter((note) => note.userId === currentUser.id && allowedCodes.has(note.clientCode))
    .sort((a, b) => String(a.clientName || "").localeCompare(String(b.clientName || ""), "fr") || String(a.date || "").localeCompare(String(b.date || "")));
}

function noteMatchesReportPeriod(note) {
  const date = String(note.date || "").slice(0, 10);
  const start = reportStartDate?.value || "";
  const end = reportEndDate?.value || "";
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

function exportVisitReport(clientOnly = false) {
  if (!currentUser) return;
  const notes = getVisibleVisitNotes()
    .filter((note) => !clientOnly || note.clientCode === selectedNotesClient?.code)
    .filter(noteMatchesReportPeriod);
  if (!notes.length) {
    alert(clientOnly ? "Aucune visite enregistrée pour ce client sur cette période." : "Aucune visite enregistrée à exporter sur cette période.");
    return;
  }
  const rows = [
    ["Commercial", "Secteur", "Code client", "Client", "Date visite", "Compte-rendu", "Relance prévue", "Motif relance", "Relance faite"],
    ...notes.map((note) => [
      note.userName || currentUser.name,
      note.clientSector || "",
      note.clientCode || "",
      note.clientName || "",
      formatNoteDate(note.date),
      note.text || "",
      note.reminderDate ? formatNoteDate(note.reminderDate) : "",
      note.reminderText || "",
      note.reminderDone ? "Oui" : "Non",
    ]),
  ];
  const scope = clientOnly && selectedNotesClient ? selectedNotesClient.code : currentUser.id;
  downloadCsv(`compte-rendu-visites-${scope}-${todayInputDate()}.csv`, rows);
  recordActivity("Compte-rendu exporté", `${notes.length} visite(s) exportée(s)${clientOnly && selectedNotesClient ? ` - ${selectedNotesClient.name}` : ""}`);
}

async function sendVisitReport(clientOnly = false) {
  if (!currentUser || !sendVisitReportButton) return;
  const notes = getVisibleVisitNotes()
    .filter((note) => !clientOnly || note.clientCode === selectedNotesClient?.code)
    .filter(noteMatchesReportPeriod);
  if (!notes.length) {
    alert(clientOnly ? "Aucune visite enregistrée pour ce client sur cette période." : "Aucune visite enregistrée à envoyer sur cette période.");
    return;
  }
  sendVisitReportButton.disabled = true;
  const previousText = sendVisitReportButton.textContent;
  sendVisitReportButton.textContent = "Envoi…";
  notesStatus.textContent = "Envoi du compte-rendu en cours…";
  try {
    const result = await postService({
      action: "sendVisitReport",
      token: currentSessionToken,
      startDate: reportStartDate?.value || "",
      endDate: reportEndDate?.value || "",
      clientOnly: clientOnly ? "1" : "",
      notes: JSON.stringify(notes.map((note) => ({
        userName: note.userName || currentUser.name,
        clientSector: note.clientSector || "",
        clientCode: note.clientCode || "",
        clientName: note.clientName || "",
        date: note.date || "",
        text: note.text || "",
        reminderDate: note.reminderDate || "",
        reminderText: note.reminderText || "",
        reminderDone: Boolean(note.reminderDone),
      }))),
    });
    notesStatus.textContent = result.message || "Compte-rendu envoyé.";
    recordActivity("Compte-rendu envoyé", `${notes.length} visite(s) envoyée(s)${clientOnly && selectedNotesClient ? ` - ${selectedNotesClient.name}` : ""}`);
  } catch (error) {
    notesStatus.textContent = error.message || "Envoi impossible pour le moment.";
  } finally {
    sendVisitReportButton.disabled = false;
    sendVisitReportButton.textContent = previousText;
  }
}

function finishVisit() {
  if (!selectedNotesClient) {
    notesStatus.textContent = "Sélectionnez un client avant de terminer le rendez-vous.";
    notesClientSearch.focus();
    return;
  }
  if (!notesText.value.trim()) {
    notesText.value = "Rendez-vous terminé";
  }
  recordActivity("Rendez-vous terminé", `${selectedNotesClient.name} (${selectedNotesClient.code})`);
  notesForm.requestSubmit();
}

function formatNoteDate(isoDate) {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function finishVisit() {
  if (!selectedNotesClient) {
    notesStatus.textContent = "Selectionnez un client avant de terminer le rendez-vous.";
    notesClientSearch.focus();
    return;
  }
  const action = visitNextAction?.value || "";
  if (!action) {
    notesStatus.textContent = "Choisissez la prochaine action avant de terminer le rendez-vous.";
    visitNextAction?.focus();
    return;
  }
  notesText.value = appendVisitSummaryToNote(action);
  if (["relance", "devis", "commande"].includes(action)) {
    const days = Math.max(0, Number(visitFollowupDays?.value) || 0);
    const reminder = new Date();
    reminder.setDate(reminder.getDate() + days);
    setReminderFieldsEnabled(true);
    noteReminderDate.value = reminder.toISOString().slice(0, 10);
    noteReminderText.value = action === "relance"
      ? "Relancer le client suite au rendez-vous"
      : action === "devis"
        ? "Faire ou envoyer le devis"
        : "Reprendre contact pour commande probable";
  } else {
    resetReminderFields();
  }
  recordActivity("Rendez-vous termine", `${selectedNotesClient.name} (${selectedNotesClient.code}) - ${actionLabel(action)}`);
  notesForm.requestSubmit();
  visitNextAction.value = "";
  if (visitFollowupDays) visitFollowupDays.value = "7";
  setVisitActionVisibility();
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getNoteActionLabel(note) {
  const text = normalize([note.text || "", note.reminderText || ""].join(" "));
  if (text.includes("devis a faire")) return "Devis a faire";
  if (text.includes("commande probable")) return "Commande probable";
  if (text.includes("a relancer") || text.includes("relance client") || text.includes("relancer le client")) return "A relancer";
  return "";
}

function reminderStatus(note) {
  if (note.reminderDone) return "none";
  if (!note.reminderDate) return getNoteActionLabel(note) ? "action" : "none";
  const today = getTodayKey();
  if (note.reminderDate < today) return "late";
  if (note.reminderDate === today) return "today";
  return "upcoming";
}

function getVisibleReminders(includeUpcoming = false) {
  if (!currentUser) return [];
  const allowedCodes = new Set(visibleClients.map((client) => client.code));
  return getStoredNotes()
    .filter((note) => note.userId === currentUser.id && allowedCodes.has(note.clientCode) && !note.reminderDone && (note.reminderDate || getNoteActionLabel(note)))
    .filter((note) => includeUpcoming || reminderStatus(note) === "late" || reminderStatus(note) === "today" || reminderStatus(note) === "action")
    .sort((a, b) => {
      const dateCompare = String(a.reminderDate || a.date || "").localeCompare(String(b.reminderDate || b.date || ""));
      if (dateCompare !== 0) return dateCompare;
      return a.clientName.localeCompare(b.clientName);
    });
}

function updateReminderBadge() {
  const dueCount = getVisibleReminders(false).length;
  notesReminderBadge.textContent = String(dueCount);
  notesReminderBadge.classList.toggle("is-hidden", dueCount === 0);
  notesTab.classList.toggle("has-reminder", dueCount > 0);
}

function setReminderFieldsEnabled(enabled) {
  noteReminderEnabled.checked = enabled;
  noteReminderFields.classList.toggle("is-open", enabled);
  noteReminderDate.disabled = !enabled;
  noteReminderText.disabled = !enabled;
  if (enabled && !noteReminderDate.value) noteReminderDate.value = getTodayKey();
}

function resetReminderFields() {
  setReminderFieldsEnabled(false);
  noteReminderDate.value = "";
  noteReminderText.value = "";
}

function findVisibleClientByCode(code) {
  return visibleClients.find((client) => client.code === code);
}

function renderHomeReminders() {
  const reminders = getVisibleReminders(false);
  updateReminderBadge();

  homeRemindersPanel.classList.toggle("is-hidden", reminders.length === 0);
  homeRemindersCount.textContent = `${reminders.length} relance${reminders.length > 1 ? "s" : ""}`;
  if (!reminders.length) {
    homeRemindersList.innerHTML = "";
    return;
  }

  homeRemindersList.innerHTML = reminders
    .map((note) => {
      const status = reminderStatus(note);
      const label = status === "late" ? "En retard" : "Aujourd’hui";
      return `
        <article class="home-reminder-card ${status}">
          <div>
            <span class="reminder-pill">${label}</span>
            <strong>${escapeHtml(note.clientName)}</strong>
            <small>${escapeHtml(formatNoteDate(note.reminderDate))} - ${escapeHtml(note.reminderText || "Relance client")}</small>
          </div>
          <div class="home-reminder-actions">
            <button class="ghost-button compact" type="button" data-open-reminder="${escapeHtml(note.id)}">Voir</button>
            <button class="primary-button compact" type="button" data-done-reminder="${escapeHtml(note.id)}">Fait</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function markReminderDone(noteId) {
  const notes = getStoredNotes();
  const index = notes.findIndex((note) => note.id === noteId && note.userId === currentUser?.id);
  if (index === -1) return;
  const doneAt = new Date().toISOString();
  notes[index] = { ...notes[index], reminderDone: true, reminderDoneAt: doneAt, updatedAt: doneAt };
  saveStoredNotes(notes);
  recordActivity("Relance client faite", `${notes[index].clientName} (${notes[index].clientCode}) - ${notes[index].reminderText || "Relance client"}`);
  renderHomeReminders();
  if (selectedNotesClient?.code === notes[index].clientCode) renderClientNotes();
  if (!selectedNotesClient) renderNotesReminderInbox();
  if (selectedNotesClient && notesReminderFocus.textContent.includes(notes[index].clientName)) hideReminderFocus();
}

function openReminderNote(noteId) {
  const note = getStoredNotes().find((item) => item.id === noteId && item.userId === currentUser?.id);
  if (!note) return;
  const client = findVisibleClientByCode(note.clientCode);
  if (!client) return;
  selectNotesClient(client);
  showReminderFocus(note);
  setActiveTab("notes");
  requestAnimationFrame(() => {
    document.querySelector(`[data-note-id="${CSS.escape(noteId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function showReminderFocus(note) {
  notesReminderFocus.classList.remove("is-hidden");
  notesReminderFocus.innerHTML = `
    <div>
      <span class="reminder-pill">${reminderStatus(note) === "late" ? "En retard" : "Relance"}</span>
      <strong>${escapeHtml(note.clientName)}</strong>
      <small>${escapeHtml(formatNoteDate(note.reminderDate))} - ${escapeHtml(note.reminderText || "Relance client")}</small>
    </div>
    <div class="home-reminder-actions">
      <button class="primary-button compact" type="button" data-done-reminder="${escapeHtml(note.id)}">Marquer fait</button>
    </div>
  `;
}

function hideReminderFocus() {
  notesReminderFocus.classList.add("is-hidden");
  notesReminderFocus.innerHTML = "";
}

function renderNotesReminderInbox() {
  const reminders = getVisibleReminders(false);
  if (!reminders.length) {
    hideReminderFocus();
    return;
  }
  notesReminderFocus.classList.remove("is-hidden");
  notesReminderFocus.innerHTML = `
    <div class="notes-reminder-inbox-header">
      <div>
        <span class="reminder-pill">${reminders.length} à traiter</span>
        <strong>Relances clients</strong>
        <small>Voici les clients à rappeler aujourd’hui ou en retard.</small>
      </div>
    </div>
    <div class="notes-reminder-inbox-list">
      ${reminders.map((note) => `
        <article class="home-reminder-card ${reminderStatus(note)}">
          <div>
            <span class="reminder-pill">${reminderStatus(note) === "late" ? "En retard" : "Aujourd’hui"}</span>
            <strong>${escapeHtml(note.clientName)}</strong>
            <small>${escapeHtml(formatNoteDate(note.reminderDate))} - ${escapeHtml(note.reminderText || "Relance client")}</small>
          </div>
          <div class="home-reminder-actions">
            <button class="ghost-button compact" type="button" data-open-reminder="${escapeHtml(note.id)}">Voir</button>
            <button class="primary-button compact" type="button" data-done-reminder="${escapeHtml(note.id)}">Fait</button>
          </div>
        </article>
      `).join("")}
    </div>
  `;
}

function getVisibleNotesForClient(client = selectedNotesClient) {
  if (!currentUser || !client) return [];
  return getStoredNotes()
    .filter((note) => note.userId === currentUser.id && note.clientCode === client.code)
    .sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      if (dateCompare !== 0) return dateCompare;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

function renderNotesSuggestions(query) {
  const cleanQuery = normalize(query.trim());
  notesClientSuggestions.innerHTML = "";

  if (!cleanQuery) {
    renderNotesEmpty();
    notesClientSuggestions.classList.remove("is-open");
    return;
  }

  const matches = visibleClients
    .filter((client) => {
      const searchable = [
        client.code,
        client.name,
        client.billingCity,
        client.billingZip,
        client.deliveryCity,
        client.deliveryZip,
        client.sector,
      ].join(" ");
      return normalize(searchable).includes(cleanQuery);
    })
    .slice(0, 12);

  if (!matches.length) {
    notesClientSuggestions.classList.remove("is-open");
    return;
  }

  matches.forEach((client) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)} - ${escapeHtml(client.sector)}</span>
    `;
    button.addEventListener("click", () => selectNotesClient(client));
    notesClientSuggestions.appendChild(button);
  });

  notesClientSuggestions.classList.add("is-open");
}

function selectNotesClient(client) {
  selectedNotesClient = client;
  editingNoteId = null;
  notesClientSearch.value = client.name;
  hideReminderFocus();
  notesClientSuggestions.classList.remove("is-open");
  notesStatus.textContent = `${client.name} - ${client.code}`;
  notesSelectedClient.innerHTML = `
    <strong>${escapeHtml(client.name)}</strong>
    <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)}</span>
    <span>${escapeHtml(client.sector)}${client.phone ? ` - ${escapeHtml(client.phone)}` : ""}</span>
  `;
  notesDate.value = todayInputDate();
  notesText.value = "";
  resetReminderFields();
  saveNoteButton.textContent = "Enregistrer la note";
  cancelEditNote.classList.add("is-hidden");
  renderClientNotes();
  recordActivity("Client consulté en notes", `${client.name} (${client.code})`);
  requestAnimationFrame(() => notesText.focus());
}

function renderNotesEmpty(message = "Recherchez un client pour afficher ses notes de rendez-vous.") {
  selectedNotesClient = null;
  editingNoteId = null;
  notesHistoryMode = "client";
  hideReminderFocus();
  notesStatus.textContent = "Aucun client sélectionné";
  notesCount.textContent = "0 note";
  notesHistoryTitle.textContent = "Notes du client";
  notesSelectedClient.innerHTML = `
    <strong>Sélectionnez un client</strong>
    <span>Choisissez un client en haut pour ajouter ou consulter ses notes de rendez-vous.</span>
  `;
  notesList.innerHTML = `<div class="notes-empty">${escapeHtml(message)}</div>`;
  notesForm.reset();
  notesDate.value = todayInputDate();
  resetReminderFields();
  saveNoteButton.textContent = "Enregistrer la note";
  cancelEditNote.classList.add("is-hidden");
  renderNotesReminderInbox();
}

function renderAllNotes() {
  notesHistoryMode = "all";
  hideReminderFocus();
  const notes = getVisibleVisitNotes().filter(noteMatchesReportPeriod).sort((a, b) => {
    const dateCompare = String(b.date || "").localeCompare(String(a.date || ""));
    if (dateCompare !== 0) return dateCompare;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
  notesStatus.textContent = "Toutes vos notes";
  notesHistoryTitle.textContent = "Mes notes";
  notesCount.textContent = `${notes.length} note${notes.length > 1 ? "s" : ""}`;

  if (!notes.length) {
    notesList.innerHTML = `
      <div class="notes-empty">
        <strong>Aucune note trouvée.</strong>
        <span>Modifiez la période ou sélectionnez un client pour ajouter une nouvelle note.</span>
      </div>
    `;
    return;
  }

  notesList.innerHTML = notes.map((note) => `
    <article class="note-card all-note-card" data-note-id="${escapeHtml(note.id)}">
      <div class="note-card-header">
        <div>
          <span class="note-date">${escapeHtml(formatNoteDate(note.date))}</span>
          <strong>${escapeHtml(note.clientName || "Client")}</strong>
          <small>${escapeHtml(note.clientCode || "")}${note.clientSector ? ` - ${escapeHtml(note.clientSector)}` : ""}</small>
        </div>
        <div class="note-actions">
          <button class="ghost-button compact" type="button" data-edit-note="${escapeHtml(note.id)}">Modifier</button>
          <button class="history-delete" type="button" data-delete-note="${escapeHtml(note.id)}" title="Supprimer cette note">×</button>
        </div>
      </div>
      <p>${escapeHtml(note.text).replaceAll("\n", "<br>")}</p>
      ${note.reminderDate ? `
        <div class="note-reminder ${reminderStatus(note)}">
          <div>
            <strong>${note.reminderDone ? "Relance faite" : "Relance prévue"}</strong>
            <span>${escapeHtml(formatNoteDate(note.reminderDate))} - ${escapeHtml(note.reminderText || "Relance client")}</span>
          </div>
          ${!note.reminderDone ? `<button class="primary-button compact" type="button" data-done-reminder="${escapeHtml(note.id)}">Marquer fait</button>` : ""}
        </div>
      ` : ""}
    </article>
  `).join("");
}

function renderClientNotes() {
  notesHistoryMode = "client";
  const notes = getVisibleNotesForClient();
  notesCount.textContent = `${notes.length} note${notes.length > 1 ? "s" : ""}`;
  notesHistoryTitle.textContent = "Notes du client";

  if (!selectedNotesClient) {
    renderNotesEmpty();
    return;
  }

  if (!notes.length) {
    notesList.innerHTML = `
      <div class="notes-empty">
        <strong>Aucune note pour ce client.</strong>
        <span>Ajoutez le compte-rendu du rendez-vous à gauche.</span>
      </div>
    `;
    return;
  }

  notesList.innerHTML = notes
    .map((note) => `
      <article class="note-card" data-note-id="${escapeHtml(note.id)}">
        <div class="note-card-header">
          <div>
            <span class="note-date">${escapeHtml(formatNoteDate(note.date))}</span>
            <small>Ajoutée le ${escapeHtml(formatNoteDate(note.createdAt))}</small>
          </div>
          <div class="note-actions">
            <button class="ghost-button compact" type="button" data-edit-note="${escapeHtml(note.id)}">Modifier</button>
            <button class="history-delete" type="button" data-delete-note="${escapeHtml(note.id)}" title="Supprimer cette note">×</button>
          </div>
        </div>
        <p>${escapeHtml(note.text).replaceAll("\n", "<br>")}</p>
        ${note.reminderDate ? `
          <div class="note-reminder ${reminderStatus(note)}">
            <div>
              <strong>${note.reminderDone ? "Relance faite" : "Relance prévue"}</strong>
              <span>${escapeHtml(formatNoteDate(note.reminderDate))} - ${escapeHtml(note.reminderText || "Relance client")}</span>
            </div>
            ${!note.reminderDone ? `<button class="primary-button compact" type="button" data-done-reminder="${escapeHtml(note.id)}">Marquer fait</button>` : ""}
          </div>
        ` : ""}
      </article>
    `)
    .join("");
}

function saveClientNote(event) {
  event.preventDefault();
  if (!currentUser || !selectedNotesClient) {
    notesStatus.textContent = "Sélectionnez un client avant d’enregistrer.";
    requestAnimationFrame(() => notesClientSearch.focus());
    return;
  }

  const text = notesText.value.trim();
  if (!text) {
    notesText.focus();
    return;
  }

  const notes = getStoredNotes();
  const now = new Date().toISOString();
  if (editingNoteId) {
    const index = notes.findIndex((note) => note.id === editingNoteId && note.userId === currentUser.id);
    if (index !== -1) {
      const reminderChanged = notes[index].reminderDate !== (noteReminderEnabled.checked ? noteReminderDate.value : "") ||
        notes[index].reminderText !== (noteReminderEnabled.checked ? noteReminderText.value.trim() : "");
      notes[index] = {
        ...notes[index],
        date: notesDate.value || todayInputDate(),
        text,
        reminderDate: noteReminderEnabled.checked ? noteReminderDate.value : "",
        reminderText: noteReminderEnabled.checked ? noteReminderText.value.trim() : "",
        reminderDone: noteReminderEnabled.checked ? (reminderChanged ? false : Boolean(notes[index].reminderDone)) : false,
        reminderDoneAt: noteReminderEnabled.checked && !reminderChanged ? (notes[index].reminderDoneAt || "") : "",
        updatedAt: now,
      };
      recordActivity("Note client modifiée", `${selectedNotesClient.name} (${selectedNotesClient.code})`);
    }
  } else {
    notes.push({
      id: `note-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      clientCode: selectedNotesClient.code,
      clientName: selectedNotesClient.name,
      clientSector: selectedNotesClient.sector,
      date: notesDate.value || todayInputDate(),
      text,
      reminderDate: noteReminderEnabled.checked ? noteReminderDate.value : "",
      reminderText: noteReminderEnabled.checked ? noteReminderText.value.trim() : "",
      reminderDone: false,
      reminderDoneAt: "",
      createdAt: now,
      updatedAt: now,
    });
    recordActivity("Note client ajoutée", `${selectedNotesClient.name} (${selectedNotesClient.code}) - ${text.slice(0, 120)}`);
  }

  saveStoredNotes(notes);
  editingNoteId = null;
  notesText.value = "";
  notesDate.value = todayInputDate();
  resetReminderFields();
  if (visitNextAction) visitNextAction.value = "";
  if (visitFollowupDays) visitFollowupDays.value = "7";
  setVisitActionVisibility();
  saveNoteButton.textContent = "Enregistrer la note";
  cancelEditNote.classList.add("is-hidden");
  if (notesHistoryMode === "all") {
    renderAllNotes();
  } else {
    renderClientNotes();
  }
  renderHomeReminders();
}

function editClientNote(noteId) {
  const note = getVisibleVisitNotes().find((item) => item.id === noteId);
  if (!note) return;
  const client = visibleClients.find((item) => item.code === note.clientCode);
  if (client && selectedNotesClient?.code !== client.code) {
    selectedNotesClient = client;
    notesClientSearch.value = client.name;
    notesStatus.textContent = `${client.name} - ${client.code}`;
    notesSelectedClient.innerHTML = `
      <strong>${escapeHtml(client.name)}</strong>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.billingZip)} ${escapeHtml(client.billingCity)}</span>
      <span>${escapeHtml(client.sector)}${client.phone ? ` - ${escapeHtml(client.phone)}` : ""}</span>
    `;
  }
  editingNoteId = note.id;
  notesDate.value = note.date;
  notesText.value = note.text;
  if (note.reminderDate) {
    setReminderFieldsEnabled(true);
    noteReminderDate.value = note.reminderDate;
    noteReminderText.value = note.reminderText || "";
  } else {
    resetReminderFields();
  }
  saveNoteButton.textContent = "Modifier la note";
  cancelEditNote.classList.remove("is-hidden");
  requestAnimationFrame(() => notesText.focus());
}

function cancelNoteEdit() {
  editingNoteId = null;
  notesText.value = "";
  notesDate.value = todayInputDate();
  resetReminderFields();
  saveNoteButton.textContent = "Enregistrer la note";
  cancelEditNote.classList.add("is-hidden");
}

function deleteClientNote(noteId) {
  const note = getVisibleVisitNotes().find((item) => item.id === noteId);
  if (!note) return;
  const wasAllNotes = notesHistoryMode === "all";
  const client = visibleClients.find((item) => item.code === note.clientCode);
  if (client && selectedNotesClient?.code !== client.code) selectedNotesClient = client;
  if (!confirm(`Supprimer la note du ${formatNoteDate(note.date)} pour ${selectedNotesClient.name} ?`)) return;
  saveStoredNotes(getStoredNotes().filter((item) => item.id !== noteId));
  if (editingNoteId === noteId) cancelNoteEdit();
  recordActivity("Note client supprimée", `${selectedNotesClient.name} (${selectedNotesClient.code}) - ${formatNoteDate(note.date)}`);
  renderClientNotes();
  if (wasAllNotes) renderAllNotes();
  renderHomeReminders();
}

function setupVoiceNotes() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  startVoiceNote.innerHTML = '<span aria-hidden="true" class="voice-note-icon">MIC</span> Dicter la note';
  if (!SpeechRecognition) {
    startVoiceNote.disabled = true;
    startVoiceNote.classList.add("is-disabled");
    voiceNoteStatus.textContent = "Dictée vocale disponible sur Chrome ou Edge. Firefox ne la prend pas en charge.";
    return;
  }

  voiceRecognition = new SpeechRecognition();
  voiceRecognition.lang = "fr-FR";
  voiceRecognition.continuous = true;
  voiceRecognition.interimResults = true;

  voiceRecognition.addEventListener("start", () => {
    voiceNoteListening = true;
    startVoiceNote.classList.add("is-listening");
    startVoiceNote.innerHTML = '<span aria-hidden="true" class="voice-note-icon">REC</span> Arrêter la dictée';
    voiceNoteStatus.textContent = "J’écoute… parlez clairement, le texte s’ajoute à la note.";
  });

  voiceRecognition.addEventListener("result", (event) => {
    let finalText = "";
    let interimText = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const transcript = event.results[index][0].transcript.trim();
      if (event.results[index].isFinal) {
        finalText += transcript + " ";
      } else {
        interimText += transcript + " ";
      }
    }

    if (finalText) {
      const separator = notesText.value.trim() ? "\n" : "";
      notesText.value = `${notesText.value.trimEnd()}${separator}${finalText.trim()}`;
      notesText.dispatchEvent(new Event("input", { bubbles: true }));
    }
    voiceNoteStatus.textContent = interimText ? `En cours : ${interimText.trim()}` : "J’écoute…";
  });

  voiceRecognition.addEventListener("end", () => {
    voiceNoteListening = false;
    startVoiceNote.classList.remove("is-listening");
    startVoiceNote.innerHTML = '<span aria-hidden="true" class="voice-note-icon">MIC</span> Dicter la note';
    if (voiceNoteStatus.textContent.startsWith("En cours")) {
      voiceNoteStatus.textContent = "Dictée terminée. Relisez puis enregistrez la note.";
    } else if (!voiceNoteStatus.textContent.includes("non disponible")) {
      voiceNoteStatus.textContent = "Dictée arrêtée. Vous pouvez relire puis enregistrer.";
    }
  });

  voiceRecognition.addEventListener("error", (event) => {
    voiceNoteListening = false;
    startVoiceNote.classList.remove("is-listening");
    startVoiceNote.innerHTML = '<span aria-hidden="true" class="voice-note-icon">MIC</span> Dicter la note';
    const messages = {
      "not-allowed": "Micro refusé. Autorisez le micro dans Chrome pour utiliser la dictée.",
      "no-speech": "Je n’ai pas entendu de voix. Réessayez en parlant plus près de la tablette.",
      "audio-capture": "Aucun micro détecté sur cet appareil.",
      network: "La dictée vocale a besoin d’une connexion internet.",
    };
    voiceNoteStatus.textContent = messages[event.error] || "La dictée vocale s’est arrêtée. Réessayez.";
  });
}

function toggleVoiceNote() {
  if (!voiceRecognition) {
    voiceNoteStatus.textContent = "Dictée vocale disponible sur Chrome ou Edge. Firefox ne la prend pas en charge.";
    return;
  }
  if (!selectedNotesClient) {
    voiceNoteStatus.textContent = "Sélectionnez d’abord un client avant de dicter une note.";
    notesClientSearch.focus();
    return;
  }
  if (voiceNoteListening) {
    voiceRecognition.stop();
    return;
  }
  try {
    voiceRecognition.start();
    recordActivity("Dictée vocale lancée", `${selectedNotesClient.name} (${selectedNotesClient.code})`);
  } catch {
    voiceNoteStatus.textContent = "La dictée est déjà en cours.";
  }
}

const departmentMapPositions = {
  "01": [67, 55], "02": [58, 28], "03": [56, 55], "04": [70, 76], "05": [73, 73], "06": [79, 78], "07": [64, 69], "08": [64, 25], "09": [49, 84], "10": [59, 35],
  "11": [55, 84], "12": [52, 72], "13": [68, 82], "14": [35, 34], "15": [53, 66], "16": [37, 63], "17": [33, 62], "18": [52, 50], "19": [48, 67],
  "21": [62, 49], "22": [24, 43], "23": [50, 61], "24": [42, 68], "25": [72, 51], "26": [64, 68], "27": [41, 33], "28": [45, 40], "29": [18, 44],
  "30": [62, 78], "31": [48, 86], "32": [43, 81], "33": [36, 73], "34": [57, 82], "35": [27, 42], "36": [48, 55], "37": [42, 51], "38": [69, 65], "39": [70, 55],
  "40": [36, 80], "41": [45, 48], "42": [59, 62], "43": [57, 67], "44": [28, 52], "45": [49, 45], "46": [48, 73], "47": [41, 76], "48": [57, 73], "49": [33, 51],
  "50": [31, 33], "51": [60, 31], "52": [63, 40], "53": [32, 45], "54": [70, 35], "55": [66, 34], "56": [22, 50], "57": [73, 33], "58": [56, 51], "59": [56, 19],
  "60": [51, 31], "61": [37, 39], "62": [52, 21], "63": [55, 61], "64": [38, 86], "65": [44, 87], "66": [55, 90], "67": [78, 37], "68": [78, 44], "69": [63, 61],
  "70": [70, 47], "71": [61, 55], "72": [38, 46], "73": [73, 65], "74": [75, 60], "75": [49, 36], "76": [43, 28], "77": [54, 37], "78": [47, 37], "79": [36, 58],
  "80": [51, 25], "81": [51, 81], "82": [47, 78], "83": [73, 82], "84": [66, 78], "85": [29, 58], "86": [39, 56], "87": [45, 61], "88": [72, 42], "89": [57, 44],
  "90": [73, 48], "91": [49, 39], "92": [48, 36], "93": [50, 36], "94": [50, 37], "95": [48, 34],
};

const allowedTourSectorKeys = new Set(["1", "2", "3", "4", "4a", "5", "5a", "6", "7", "8", "9"]);

function getSectorKey(sector) {
  return normalize(sector || "")
    .replace(/^secteur\s*/, "")
    .replace(/^0+/, "")
    .toLowerCase();
}

function isAllowedTourClient(client) {
  const sectorText = normalize(client.sector || "");
  if (!sectorText || sectorText.includes("belg") || sectorText.includes("purecrea")) return false;
  return allowedTourSectorKeys.has(getSectorKey(client.sector));
}

function clientAddressParts(client) {
  return [
    client.deliveryAddress,
    `${client.deliveryZip || ""} ${client.deliveryCity || ""}`.trim(),
  ].filter((part) => part && !normalize(part).includes("none"));
}

function getClientRouteAddress(client) {
  const parts = clientAddressParts(client);
  if (!parts.length) return "";
  const country = /belg|belgi|bruxelles|brussel|herentals|anvers|antwerp/i.test(parts.join(" ")) ? "Belgique" : "France";
  return [...parts, country].join(", ");
}

function getTourClients() {
  return visibleClients.filter(isAllowedTourClient).sort((a, b) => {
    const cityCompare = (a.deliveryCity || a.billingCity || "").localeCompare(b.deliveryCity || b.billingCity || "", "fr");
    if (cityCompare !== 0) return cityCompare;
    return (a.name || "").localeCompare(b.name || "", "fr");
  });
}

function getFilteredTourClients() {
  const query = normalize(tourSearch?.value || "");
  const clients = getTourClients();
  const filteredClients = query ? clients.filter((client) => normalize([
    client.code,
    client.name,
    client.billingCity,
    client.billingZip,
    client.deliveryCity,
    client.deliveryZip,
    client.deliveryAddress,
    client.sector,
  ].join(" ")).includes(query)) : clients;

  if (!tourUserLocation) return filteredClients;
  return [...filteredClients].sort((a, b) => {
    const distanceA = getTourClientDistanceKm(a);
    const distanceB = getTourClientDistanceKm(b);
    if (distanceA === null && distanceB === null) return 0;
    if (distanceA === null) return 1;
    if (distanceB === null) return -1;
    return distanceA - distanceB;
  });
}

function getSelectedTourClients() {
  return Array.from(selectedTourCodes)
    .map((code) => visibleClients.find((client) => client.code === code))
    .filter(Boolean)
    .filter(isAllowedTourClient);
}

function getDepartmentFromZip(zip) {
  const cleanZip = String(zip || "").trim().toUpperCase();
  if (/^2A/.test(cleanZip)) return "2A";
  if (/^2B/.test(cleanZip)) return "2B";
  const match = cleanZip.match(/\d{2}/);
  return match ? match[0] : "";
}

function hashClientCode(value) {
  return String(value || "").split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function getClientMapPosition(client, scopeClients = visibleClients) {
  const dept = getDepartmentFromZip(client.deliveryZip || client.billingZip);
  const base = departmentMapPositions[dept] || [50, 52];
  const sameDepartmentClients = scopeClients.filter((item) => getDepartmentFromZip(item.deliveryZip || item.billingZip) === dept);
  const index = Math.max(0, sameDepartmentClients.findIndex((item) => item.code === client.code));
  const count = Math.max(1, sameDepartmentClients.length);
  const angle = index * 2.399963229728653;
  const ring = Math.sqrt(index + 1);
  const radius = Math.min(8.5, 1.6 + count * 0.16);
  const hash = hashClientCode(client.code);
  const jitterX = Math.cos(angle) * ring * radius * 0.34 + ((hash % 3) - 1) * 0.35;
  const jitterY = Math.sin(angle) * ring * radius * 0.26 + (((hash / 5) % 3) - 1) * 0.35;
  return {
    x: Math.max(8, Math.min(92, base[0] + jitterX)),
    y: Math.max(10, Math.min(92, base[1] + jitterY)),
  };
}

function parseCoordinate(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(String(value).replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

function getClientCoordinates(client, scopeClients = visibleClients) {
  const latitude = parseCoordinate(client.latitude ?? client.lat);
  const longitude = parseCoordinate(client.longitude ?? client.lng ?? client.lon);
  if (latitude !== null && longitude !== null) {
    return { lat: latitude, lng: longitude, precise: true };
  }
  return null;
}

function distanceKmBetweenPoints(a, b) {
  if (!a || !b) return 0;
  const earthRadius = 6371;
  const toRad = (value) => value * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

function getTourClientDistanceKm(client) {
  if (!tourUserLocation) return null;
  const coordinates = getClientCoordinates(client);
  if (!coordinates) return null;
  return distanceKmBetweenPoints(tourUserLocation, coordinates);
}

function formatDistanceKm(distance) {
  if (distance === null || distance === undefined || !Number.isFinite(distance)) return "";
  if (distance < 1) return `${Math.round(distance * 1000)} m`;
  if (distance < 10) return `${distance.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(distance)} km`;
}

function updateTourLocationStatus(message = "") {
  if (tourLocationStatus) {
    if (message) tourLocationStatus.textContent = message;
    else if (tourUserLocation) {
      const accuracy = tourUserLocation.accuracy ? ` · précision ${formatDistanceKm(tourUserLocation.accuracy / 1000)}` : "";
      tourLocationStatus.textContent = `Position active${accuracy}`;
    } else {
      tourLocationStatus.textContent = "Carte interactive";
    }
  }
  if (locateTourUser) {
    locateTourUser.textContent = tourLocationWatchId === null ? "Me localiser" : "Arrêter localisation";
    locateTourUser.classList.toggle("is-active", tourLocationWatchId !== null);
  }
}

function renderTourUserLocation() {
  if (!tourMapInstance || !tourUserLocationLayer) return;
  tourUserLocationLayer.clearLayers();
  if (!tourUserLocation) return;
  const latLng = [tourUserLocation.lat, tourUserLocation.lng];
  const accuracy = Number(tourUserLocation.accuracy) || 0;
  if (accuracy > 0) {
    L.circle(latLng, {
      radius: accuracy,
      color: "#2563eb",
      weight: 1,
      fillColor: "#60a5fa",
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(tourUserLocationLayer);
  }
  L.circleMarker(latLng, {
    radius: 9,
    color: "#ffffff",
    weight: 3,
    fillColor: "#2563eb",
    fillOpacity: 1,
  })
    .bindPopup(`<strong>Vous êtes ici</strong><br><small>${escapeHtml(tourLocationStatus?.textContent || "Position active")}</small>`)
    .addTo(tourUserLocationLayer);
}

function stopTourLocationTracking(message = "") {
  if (tourLocationWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(tourLocationWatchId);
  }
  tourLocationWatchId = null;
  tourFollowUserLocation = false;
  updateTourLocationStatus(message || (tourUserLocation ? "Position conservée" : "Carte interactive"));
}

function startTourLocationTracking() {
  if (!navigator.geolocation) {
    updateTourLocationStatus("Localisation indisponible sur cet appareil");
    return;
  }
  if (!initTourMap()) return;
  if (tourLocationWatchId !== null) {
    stopTourLocationTracking("Localisation arrêtée");
    renderTourPlanner();
    return;
  }
  tourFollowUserLocation = true;
  updateTourLocationStatus("Autorisation localisation...");
  tourLocationWatchId = navigator.geolocation.watchPosition((position) => {
    tourUserLocation = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy || 0,
      updatedAt: Date.now(),
    };
    updateTourLocationStatus();
    renderTourPlanner();
    if (tourFollowUserLocation && tourMapInstance) {
      tourMapInstance.setView([tourUserLocation.lat, tourUserLocation.lng], Math.max(tourMapInstance.getZoom(), 12));
    }
  }, (error) => {
    const messages = {
      1: "Localisation refusée",
      2: "Position introuvable",
      3: "Localisation trop longue",
    };
    stopTourLocationTracking(messages[error.code] || "Localisation impossible");
  }, {
    enableHighAccuracy: true,
    maximumAge: 15000,
    timeout: 12000,
  });
  updateTourLocationStatus("Recherche position...");
}

function getSelectedTourStats(codes = Array.from(selectedTourCodes)) {
  const clients = codes
    .map((code) => visibleClients.find((client) => client.code === code))
    .filter(Boolean)
    .filter(isAllowedTourClient);
  const coordinates = clients.map((client) => getClientCoordinates(client)).filter(Boolean);
  let straightDistance = 0;
  for (let index = 1; index < coordinates.length; index += 1) {
    straightDistance += distanceKmBetweenPoints(coordinates[index - 1], coordinates[index]);
  }
  const estimatedDistance = straightDistance ? Math.round(straightDistance * 1.28) : 0;
  const estimatedMinutes = estimatedDistance ? Math.round((estimatedDistance / 55) * 60 + clients.length * 8) : 0;
  return {
    clients,
    clientCount: clients.length,
    gpsCount: coordinates.length,
    distanceKm: estimatedDistance,
    minutes: estimatedMinutes,
  };
}

function formatDuration(minutes) {
  if (!minutes) return "--";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return `${hours} h ${String(rest).padStart(2, "0")}`;
}

function initTourMap() {
  if (!tourMap) return false;
  if (!window.L) {
    tourMap.innerHTML = `<div class="tour-map-unavailable">Carte interactive indisponible. Vérifiez la connexion internet puis rechargez la page.</div>`;
    return false;
  }
  if (tourMapInstance) return true;
  tourMap.innerHTML = "";
  tourMapInstance = L.map(tourMap, { scrollWheelZoom: true, preferCanvas: true }).setView([46.7, 2.4], 6);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(tourMapInstance);
  tourMarkersLayer = L.layerGroup().addTo(tourMapInstance);
  tourRouteLayer = L.layerGroup().addTo(tourMapInstance);
  tourUserLocationLayer = L.layerGroup().addTo(tourMapInstance);
  tourMapInstance.on("zoomend", updateTourMarkerLabels);
  setTimeout(() => tourMapInstance.invalidateSize(), 150);
  return true;
}

function updateTourMarkerLabels() {
  if (!tourMapInstance) return;
  const showLabels = tourMapInstance.getZoom() >= TOUR_MARKER_LABEL_ZOOM;
  tourMarkerByCode.forEach((marker, code) => {
    const name = tourMarkerNameByCode.get(code) || "";
    marker.unbindTooltip();
    marker.bindTooltip(name, {
      direction: "top",
      sticky: !showLabels,
      permanent: showLabels,
      className: "tour-marker-label",
    });
  });
}

function renderInteractiveTourMap(clients) {
  if (!initTourMap()) return;
  tourMarkersLayer.clearLayers();
  tourRouteLayer.clearLayers();
  tourMarkerByCode = new Map();
  tourMarkerNameByCode = new Map();
  const selectedClients = getSelectedTourClients();
  const bounds = [];
  const selectedCoordinates = [];
  const showLabels = tourMapInstance.getZoom() >= TOUR_MARKER_LABEL_ZOOM;

  clients.forEach((client) => {
    const coordinates = getClientCoordinates(client, clients);
    if (!coordinates) return;
    const selected = selectedTourCodes.has(client.code);
    const marker = L.circleMarker([coordinates.lat, coordinates.lng], {
      radius: selected ? 8 : 5,
      color: selected ? "#e70013" : "#111827",
      weight: selected ? 3 : 2,
      fillColor: selected ? "#e70013" : "#111827",
      fillOpacity: selected ? 0.9 : 0.75,
    }).addTo(tourMarkersLayer);
    marker.bindTooltip(client.name, {
      direction: "top",
      sticky: !showLabels,
      permanent: showLabels,
      className: "tour-marker-label",
    });
    marker.bindPopup(`
      <strong>${escapeHtml(client.name)}</strong><br>
      <span>${escapeHtml(client.code)} - ${escapeHtml(client.sector || "")}</span><br>
      <small>${escapeHtml(getClientRouteAddress(client) || "Adresse incomplète")}</small><br>
      <small>Position GPS vérifiée</small>
    `);
    marker.on("click", () => toggleTourClient(client.code));
    tourMarkerByCode.set(client.code, marker);
    tourMarkerNameByCode.set(client.code, client.name);
    bounds.push([coordinates.lat, coordinates.lng]);
  });

  selectedClients.forEach((client) => {
    const coordinates = getClientCoordinates(client, clients);
    if (!coordinates) return;
    selectedCoordinates.push([coordinates.lat, coordinates.lng]);
  });

  if (selectedCoordinates.length > 1) {
    L.polyline(selectedCoordinates, { color: "#e70013", weight: 4, opacity: 0.72, dashArray: "8 8" }).addTo(tourRouteLayer);
  }

  const fitPoints = selectedCoordinates.length ? selectedCoordinates : bounds;
  if (fitPoints.length === 1) {
    tourMapInstance.setView(fitPoints[0], 11);
  } else if (fitPoints.length > 1) {
    tourMapInstance.fitBounds(fitPoints, { padding: [26, 26], maxZoom: selectedCoordinates.length ? 12 : 8 });
  }
  renderTourUserLocation();
  updateTourRouteSummary();
}

function updateTourRouteSummary() {
  if (!tourRouteSummary) return;
  const stats = getSelectedTourStats();
  const distanceText = stats.distanceKm && stats.gpsCount >= 2 ? `env. ${stats.distanceKm} km` : "--";
  const timeText = stats.minutes && stats.gpsCount >= 2 ? formatDuration(stats.minutes) : "--";
  const gpsText = stats.clientCount ? `${stats.gpsCount}/${stats.clientCount} avec GPS` : "Aucun client coche";
  tourRouteSummary.innerHTML = `
    <strong>${stats.clientCount} client${stats.clientCount > 1 ? "s" : ""}</strong>
    <span>Distance estimee : ${escapeHtml(distanceText)}</span>
    <span>Temps estime : ${escapeHtml(timeText)}</span>
    <small>${escapeHtml(gpsText)}</small>
  `;
}

function getAllSavedTours() {
  try {
    return JSON.parse(localStorage.getItem(savedToursStorageKey) || "{}");
  } catch {
    return {};
  }
}

function getCurrentUserSavedTours() {
  if (!currentUser) return [];
  const saved = getAllSavedTours();
  return Array.isArray(saved[currentUser.id]) ? saved[currentUser.id] : [];
}

function saveCurrentUserTours(tours) {
  if (!currentUser) return;
  const saved = getAllSavedTours();
  saved[currentUser.id] = tours;
  localStorage.setItem(savedToursStorageKey, JSON.stringify(saved));
}

function renderSavedTours() {
  if (!savedTourSelect) return;
  const tours = getCurrentUserSavedTours();
  savedTourSelect.innerHTML = tours.length
    ? `<option value="">Choisir une tournée</option>${tours.map((tour) => `<option value="${escapeHtml(tour.id)}">${escapeHtml(tour.name)} (${tour.codes.length})</option>`).join("")}`
    : `<option value="">Aucune tournée enregistrée</option>`;
  loadTourButton.disabled = tours.length === 0;
  deleteTourButton.disabled = tours.length === 0;
}

function saveCurrentTour() {
  const codes = Array.from(selectedTourCodes);
  if (!codes.length) {
    alert("Sélectionnez au moins un client avant de sauvegarder une tournée.");
    return;
  }
  const name = tourName.value.trim();
  if (!name) {
    alert("Donnez un nom à la tournée avant de la sauvegarder.");
    tourName.focus();
    return;
  }
  const tours = getCurrentUserSavedTours();
  const existingIndex = tours.findIndex((tour) => normalize(tour.name) === normalize(name));
  const payload = {
    id: existingIndex >= 0 ? tours[existingIndex].id : `tour-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name,
    codes,
    updatedAt: new Date().toISOString(),
    createdAt: existingIndex >= 0 ? tours[existingIndex].createdAt : new Date().toISOString(),
  };
  if (existingIndex >= 0) tours[existingIndex] = payload;
  else tours.push(payload);
  saveCurrentUserTours(tours.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true })));
  renderSavedTours();
  savedTourSelect.value = payload.id;
  recordActivity("Tournée sauvegardée", `${payload.name} - ${payload.codes.length} client(s)`);
}

function loadSavedTour() {
  const id = savedTourSelect.value;
  const tour = getCurrentUserSavedTours().find((item) => item.id === id);
  if (!tour) return;
  const allowedCodes = new Set(getTourClients().map((client) => client.code));
  selectedTourCodes = new Set(tour.codes.filter((code) => allowedCodes.has(code)));
  tourName.value = tour.name;
  renderTourPlanner();
  recordActivity("Tournée chargée", `${tour.name} - ${selectedTourCodes.size} client(s)`);
}

function deleteSavedTour() {
  const id = savedTourSelect.value;
  const tours = getCurrentUserSavedTours();
  const tour = tours.find((item) => item.id === id);
  if (!tour) return;
  if (!confirm(`Supprimer la tournée "${tour.name}" ?`)) return;
  saveCurrentUserTours(tours.filter((item) => item.id !== id));
  savedTourSelect.value = "";
  renderSavedTours();
  recordActivity("Tournée supprimée", tour.name);
}

function focusTourClientOnMap(code) {
  const client = visibleClients.find((item) => item.code === code);
  if (!client || !tourMapInstance) return;
  const coordinates = getClientCoordinates(client, getFilteredTourClients());
  if (!coordinates) return;
  tourMapInstance.setView([coordinates.lat, coordinates.lng], 15);
  tourMarkerByCode.get(code)?.openPopup();
}

function renderSavedTours() {
  if (!savedTourSelect) return;
  const tours = getCurrentUserSavedTours();
  savedTourSelect.innerHTML = tours.length
    ? `<option value="">Choisir une tournee</option>${tours.map((tour) => {
        const stats = tour.stats || getSelectedTourStats(tour.codes);
        const distance = stats.distanceKm ? ` - env. ${stats.distanceKm} km` : "";
        return `<option value="${escapeHtml(tour.id)}">${escapeHtml(tour.name)} (${tour.codes.length})${distance}</option>`;
      }).join("")}`
    : `<option value="">Aucune tournee enregistree</option>`;
  loadTourButton.disabled = tours.length === 0;
  deleteTourButton.disabled = tours.length === 0;
}

function saveCurrentTour() {
  const codes = Array.from(selectedTourCodes);
  if (!codes.length) {
    alert("Selectionnez au moins un client avant de sauvegarder une tournee.");
    return;
  }
  const name = tourName.value.trim();
  if (!name) {
    alert("Donnez un nom a la tournee avant de la sauvegarder.");
    tourName.focus();
    return;
  }
  const tours = getCurrentUserSavedTours();
  const existingIndex = tours.findIndex((tour) => normalize(tour.name) === normalize(name));
  const stats = getSelectedTourStats(codes);
  const payload = {
    id: existingIndex >= 0 ? tours[existingIndex].id : `tour-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name,
    codes,
    stats: {
      clientCount: stats.clientCount,
      gpsCount: stats.gpsCount,
      distanceKm: stats.distanceKm,
      minutes: stats.minutes,
    },
    updatedAt: new Date().toISOString(),
    createdAt: existingIndex >= 0 ? tours[existingIndex].createdAt : new Date().toISOString(),
  };
  if (existingIndex >= 0) tours[existingIndex] = payload;
  else tours.push(payload);
  saveCurrentUserTours(tours.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true })));
  renderSavedTours();
  savedTourSelect.value = payload.id;
  updateTourRouteSummary();
  recordActivity("Tournee sauvegardee", `${payload.name} - ${payload.codes.length} client(s) - ${payload.stats.distanceKm || 0} km estimes`);
}

function renderTourPlanner() {
  if (!tourMap || !tourClientList || !tourSelectedList) return;
  const filteredClients = getFilteredTourClients();
  const allowedCodes = new Set(getTourClients().map((client) => client.code));
  selectedTourCodes = new Set(Array.from(selectedTourCodes).filter((code) => allowedCodes.has(code)));
  const selectedClients = getSelectedTourClients();
  const selectedCount = selectedClients.length;
  const mappedCount = filteredClients.filter((client) => getClientCoordinates(client)).length;
  if (tourMapTitle) {
    tourMapTitle.textContent = currentUser?.role === "admin" ? "Tous les clients France" : "Clients du secteur";
  }
  tourSelectionCount.textContent = `${selectedCount} client${selectedCount > 1 ? "s" : ""} sélectionné${selectedCount > 1 ? "s" : ""}`;
  tourResultCount.textContent = `${filteredClients.length} client${filteredClients.length > 1 ? "s" : ""} · ${mappedCount} sur la carte${tourUserLocation ? " · proches d'abord" : ""}`;
  openGoogleMapsRoute.disabled = selectedCount === 0;
  openWazeRoute.disabled = selectedCount === 0;
  clearTourSelection.disabled = selectedCount === 0;

  tourSelectedList.innerHTML = selectedClients.length
    ? selectedClients.map((client, index) => `
        <article class="tour-route-item">
          <strong>${index + 1}. ${escapeHtml(client.name)}</strong>
          <span>${escapeHtml(getClientRouteAddress(client) || "Adresse incomplète")}</span>
          <button class="tour-remove" type="button" title="Retirer" data-tour-toggle="${escapeHtml(client.code)}">×</button>
        </article>
      `).join("")
    : `<div class="tour-empty">Cochez les clients à visiter. Ils apparaîtront ici dans l'ordre de sélection.</div>`;

  tourClientList.innerHTML = filteredClients.length
    ? filteredClients.map((client) => {
        const selected = selectedTourCodes.has(client.code);
        const address = getClientRouteAddress(client);
        const hasGps = Boolean(getClientCoordinates(client));
        const distance = getTourClientDistanceKm(client);
        const distanceText = distance !== null ? ` · ${formatDistanceKm(distance)}` : "";
        return `
          <article class="tour-client-card ${selected ? "is-selected" : ""}" data-tour-card="${escapeHtml(client.code)}" data-tour-toggle="${escapeHtml(client.code)}">
            <label>
              <input type="checkbox" ${selected ? "checked" : ""} data-tour-toggle="${escapeHtml(client.code)}" />
              <span>
                <strong>${escapeHtml(client.name)}</strong>
                <small>${escapeHtml(client.code)} - ${escapeHtml(client.deliveryZip || client.billingZip || "")} ${escapeHtml(client.deliveryCity || client.billingCity || "")}${escapeHtml(distanceText)}</small>
              </span>
            </label>
            <em>${escapeHtml(address || "Adresse incomplète")}${hasGps ? "" : " · GPS à corriger"}</em>
          </article>
        `;
      }).join("")
    : `<div class="tour-empty">Aucun client trouvé. Effacez la recherche pour revenir à la liste complète.</div>`;

  renderInteractiveTourMap(filteredClients);
  renderSavedTours();
}

function toggleTourClient(code) {
  if (!code) return;
  if (selectedTourCodes.has(code)) selectedTourCodes.delete(code);
  else selectedTourCodes.add(code);
  renderTourPlanner();
  focusTourClientOnMap(code);
}

function clearTour() {
  selectedTourCodes = new Set();
  renderTourPlanner();
}

function openGoogleRoute() {
  const routeClients = getSelectedTourClients().filter((client) => getClientRouteAddress(client)).slice(0, 10);
  if (!routeClients.length) return;
  const addresses = routeClients.map(getClientRouteAddress);
  const destination = addresses[addresses.length - 1];
  const waypoints = addresses.slice(0, -1).join("|");
  const url = `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination)}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}`;
  recordActivity("Tournée Google Maps ouverte", `${routeClients.length} client(s) - ${routeClients.map((client) => client.name).join(", ")}`);
  window.open(url, "_blank", "noopener");
}

function openWazeNextClient() {
  const client = getSelectedTourClients().find((item) => getClientRouteAddress(item));
  if (!client) return;
  const url = `https://waze.com/ul?q=${encodeURIComponent(getClientRouteAddress(client))}&navigate=yes`;
  recordActivity("Tournée Waze ouverte", `${client.name} (${client.code})`);
  window.open(url, "_blank", "noopener");
}

function openClientWazeByCode(code) {
  const client = (allClients || []).find((item) => item.code === code) || (visibleClients || []).find((item) => item.code === code);
  if (!client) return;
  const address = getClientRouteAddress(client);
  if (!address) return;
  const url = `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
  recordActivity("Itinéraire Waze ouvert", `${client.name} (${client.code})`);
  window.open(url, "_blank", "noopener");
}

function prospectionUserName(userId) {
  return prospectionUsers.find((user) => user.id === userId)?.name || userId || "Commercial";
}

function prospectionStatusLabel(status) {
  return prospectionStatusOptions[status] || prospectionStatusOptions.to_call;
}

function isProspectionComplete(record) {
  return completedProspectionStatuses.has(record.status) || record.completed === true;
}

function loadProspectionLocalFollowup() {
  try {
    return JSON.parse(localStorage.getItem(prospectionLocalStorageKey) || "{}");
  } catch {
    return {};
  }
}

function saveProspectionLocalFollowup(record) {
  const stored = loadProspectionLocalFollowup();
  stored[record.id] = { ...(stored[record.id] || {}), ...record };
  localStorage.setItem(prospectionLocalStorageKey, JSON.stringify(stored));
}

function loadDismissedProspectionIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(prospectionDismissedStorageKey) || "[]");
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markProspectionDismissed(id) {
  const dismissed = loadDismissedProspectionIds();
  dismissed.add(id);
  localStorage.setItem(prospectionDismissedStorageKey, JSON.stringify([...dismissed]));
  const followup = loadProspectionLocalFollowup();
  delete followup[id];
  localStorage.setItem(prospectionLocalStorageKey, JSON.stringify(followup));
}

function normalizeProspectionRecord(record) {
  const status = record.status || (record.completed ? "interested" : "to_call");
  return {
    ...record,
    id: record.id || `prospect-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    company: record.company || record.entreprise || "",
    city: record.city || record.ville || "",
    zip: record.zip || record.codePostal || record.postalCode || "",
    phone: record.phone || record.telephone || "",
    email: record.email || record.mail || "",
    manager: record.manager || record.contact || "",
    sector: record.sector || record.secteur || "",
    userId: record.userId || record.commercialId || currentUser?.id || "",
    userName: record.userName || record.commercial || prospectionUserName(record.userId),
    status,
    nextAction: record.nextAction || (status === "callback" ? "Relancer" : "Voir le numéro"),
    callbackDate: record.callbackDate || record.recallDate || "",
    response: record.response || "",
    notes: record.notes || "",
    completed: completedProspectionStatuses.has(status) || record.completed === true,
    updatedAt: record.updatedAt || "",
  };
}

function mergeProspectionRecords(serviceRecords = []) {
  const merged = new Map();
  initialProspectionRecords.forEach((record) => merged.set(record.id, normalizeProspectionRecord(record)));
  serviceRecords.forEach((record) => {
    const normalized = normalizeProspectionRecord(record);
    merged.set(normalized.id, { ...(merged.get(normalized.id) || {}), ...normalized, seed: false });
  });
  const localFollowup = loadProspectionLocalFollowup();
  Object.entries(localFollowup).forEach(([id, record]) => {
    merged.set(id, normalizeProspectionRecord({ ...(merged.get(id) || {}), ...record, id }));
  });
  const dismissed = loadDismissedProspectionIds();
  dismissed.forEach((id) => merged.delete(id));
  return [...merged.values()];
}

function buildProspectionUsers(serviceUsers = []) {
  const users = new Map();
  adminCommercials.forEach((commercial) => users.set(commercial.id, commercial.name));
  initialProspectionRecords.forEach((record) => users.set(record.userId, record.userName));
  serviceUsers.forEach((user) => users.set(user.id, user.name));
  users.delete("admin");
  return [...users.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

function getVisibleProspectionRecords() {
  const scope = currentUser?.role === "admin" ? prospectionCommercialFilter.value : currentUser?.id;
  const statusScope = prospectionStatusFilter?.value || "active";
  const today = todayInputDate();
  return prospectionRecords.filter((record) => {
    const sameUser = scope === "all" || record.userId === scope;
    const sameStatus = statusScope === "all"
      || (statusScope === "today" ? record.status === "callback" && (!record.callbackDate || record.callbackDate <= today) : false)
      || (statusScope === "active" ? !isProspectionComplete(record) : record.status === statusScope);
    return sameUser && sameStatus;
  });
}

function updateProspectionProgress() {
  const scope = currentUser?.role === "admin" ? prospectionCommercialFilter.value : currentUser?.id;
  const scopedRecords = prospectionRecords.filter((record) => scope === "all" || record.userId === scope);
  const currentWeekKey = getIsoWeekKey();
  const isCompletedThisWeek = (record) => isProspectionComplete(record) && record.completedWeekKey === currentWeekKey;
  const userCount = currentUser?.role === "admin" && prospectionCommercialFilter.value === "all"
    ? Math.max(1, prospectionUsers.length)
    : 1;
  const completed = scopedRecords.filter(isCompletedThisWeek).length;
  const goal = currentUser?.role === "admin" ? Math.max(1, 5 * userCount) : 5;
  prospectionProgressValue.textContent = `${completed} / ${goal}`;
  prospectionProgressBar.style.width = `${Math.min(100, Math.round((completed / goal) * 100))}%`;
  prospectionWeekLabel.textContent = currentUser?.role === "admin"
    ? `${userCount} commercial${userCount > 1 ? "aux" : ""} · semaine en cours`
    : "Cette semaine";
}

function renderProspectionAdminSummary() {
  if (!prospectionAdminSummary) return;
  const admin = currentUser?.role === "admin";
  prospectionAdminSummary.classList.toggle("is-hidden", !admin);
  if (!admin) return;
  const cards = prospectionUsers.map((user) => {
    const records = prospectionRecords.filter((record) => record.userId === user.id);
    const done = records.filter(isProspectionComplete).length;
    const callbacks = records.filter((record) => record.status === "callback").length;
    const interested = records.filter((record) => record.status === "interested").length;
    const noAnswer = records.filter((record) => record.status === "no_answer").length;
    const rate = records.length ? Math.round((done / records.length) * 100) : 0;
    return `<article><strong>${escapeHtml(user.name)}</strong><span>${done}/${records.length} traités</span><small>${callbacks} relance${callbacks > 1 ? "s" : ""} · ${interested} intéressé${interested > 1 ? "s" : ""} · ${noAnswer} sans réponse · ${rate}%</small></article>`;
  }).join("");
  const reviewCount = prospectionRecords.filter((record) => record.reviewNote).length;
  prospectionAdminSummary.innerHTML = `${cards}<article class="is-review"><strong>À contrôler</strong><span>${reviewCount}</span><small>affectations particulières</small></article>`;
}

function renderProspectionRecords() {
  updateProspectionProgress();
  renderProspectionAdminSummary();
  const records = getVisibleProspectionRecords().slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if (!records.length) {
    prospectionList.innerHTML = `<div class="empty-state prospection-empty"><strong>Aucun prospect à traiter</strong><span>Changez le filtre de suivi pour revoir les prospects déjà traités.</span></div>`;
    return;
  }
  prospectionList.innerHTML = records.map((record) => `
    <details class="prospection-card ${isProspectionComplete(record) ? "is-complete" : ""}" data-prospection-card="${escapeHtml(record.id)}">
      <summary>
        <span><strong>${escapeHtml(record.company)}</strong><small>${escapeHtml([record.zip, record.city].filter(Boolean).join(" "))} · ${escapeHtml(record.sector || "")}${currentUser?.role === "admin" ? ` · ${escapeHtml(record.userName || prospectionUserName(record.userId))}` : ""}</small></span>
        <span class="prospection-summary-actions">
          <span class="status-pill">${escapeHtml(prospectionStatusLabel(record.status))}</span>
          <button type="button" class="prospection-dismiss" data-dismiss-prospect="${escapeHtml(record.id)}" title="Déjà client / me connaît déjà - retirer de la liste" aria-label="Retirer ${escapeHtml(record.company)} de la liste des prospects">✕</button>
        </span>
      </summary>
      <div class="prospection-contact-row">
        ${record.phone ? `<span class="prospection-phone"><small>Numéro</small><strong>${escapeHtml(record.phone)}</strong></span>` : `<span class="prospection-muted">Téléphone manquant</span>`}
        ${record.email ? `<a class="ghost-button" href="mailto:${escapeHtml(record.email)}">E-mail</a>` : ""}
        <a class="ghost-button" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([record.company, record.zip, record.city].filter(Boolean).join(" "))}">Itinéraire</a>
      </div>
      ${record.reviewNote ? `<p class="prospection-review-note">${escapeHtml(record.reviewNote)}</p>` : ""}
      <div class="prospection-fields">
        <label>Nom du dirigeant<input data-prospect-field="manager" value="${escapeHtml(record.manager || "")}" placeholder="Prénom et nom" /></label>
        <label>Téléphone<input data-prospect-field="phone" value="${escapeHtml(record.phone || "")}" inputmode="tel" placeholder="06 00 00 00 00" /></label>
        <label>Adresse e-mail<input data-prospect-field="email" value="${escapeHtml(record.email || "")}" inputmode="email" placeholder="contact@entreprise.fr" /></label>
        <label>Réponse
          <select data-prospect-field="status">
            ${Object.entries(prospectionStatusOptions).map(([value, label]) => `<option value="${value}" ${record.status === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
          </select>
        </label>
        <label>Date de relance<input data-prospect-field="callbackDate" type="date" value="${escapeHtml(record.callbackDate || "")}" /></label>
        <label>Prochaine action<input data-prospect-field="nextAction" value="${escapeHtml(record.nextAction || "")}" placeholder="Ex. rappeler mardi, envoyer tarifs..." /></label>
        <label class="prospection-notes">Compte-rendu<textarea data-prospect-field="notes" rows="3" placeholder="Réponse du prospect, besoin, prochaine action...">${escapeHtml(record.notes || "")}</textarea></label>
        <button class="primary-button" type="button" data-save-prospect="${escapeHtml(record.id)}">Enregistrer</button>
      </div>
    </details>`).join("");
}

async function loadProspectionData() {
  if (!currentUser) return;
  prospectionStatus.textContent = "Chargement de la prospection…";
  try {
    const result = await postService({ action: "getProspectionData" });
    prospectionRecords = mergeProspectionRecords(Array.isArray(result.records) ? result.records : []);
    prospectionUsers = buildProspectionUsers(Array.isArray(result.users) ? result.users : []);
    prospectionWeekKey = result.weekKey || "";
    const admin = currentUser.role === "admin";
    prospectionCommercialFilterWrap.classList.toggle("is-hidden", !admin);
    prospectionSectorSelectWrap?.classList.toggle("is-hidden", !admin);
    prospectionExportButton.classList.toggle("is-hidden", !admin);
    prospectionImportWrap?.classList.toggle("is-hidden", !admin);
    if (admin) {
      const selected = prospectionCommercialFilter.value || "all";
      prospectionCommercialFilter.innerHTML = `<option value="all">Tous les commerciaux</option>${prospectionUsers.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)}</option>`).join("")}`;
      prospectionCommercialFilter.value = prospectionUsers.some((user) => user.id === selected) ? selected : "all";
      if (prospectionSectorSelect && !prospectionSectorSelect.dataset.filled) {
        prospectionSectorSelect.innerHTML = prospectionSectorList.map((sector) => `<option value="${escapeHtml(sector)}">${escapeHtml(sector)}</option>`).join("");
        prospectionSectorSelect.dataset.filled = "1";
      }
    }
    prospectionStatus.textContent = `${prospectionRecords.length} prospects prêts à traiter.`;
    renderProspectionRecords();
  } catch (error) {
    prospectionRecords = mergeProspectionRecords([]);
    prospectionUsers = buildProspectionUsers([]);
    prospectionStatus.textContent = "Mode local : la liste reste utilisable, la synchro Drive est indisponible.";
    renderProspectionRecords();
  }
}

async function saveProspectionRecord(record) {
  prospectionStatus.textContent = "Enregistrement…";
  const previous = prospectionRecords.find((item) => item.id === record.id);
  const wasCompleteBefore = previous ? isProspectionComplete(previous) : false;
  const completeRecord = normalizeProspectionRecord({
    ...(previous || {}),
    ...record,
    updatedAt: new Date().toISOString(),
  });
  completeRecord.completed = isProspectionComplete(completeRecord);
  if (completeRecord.completed) {
    completeRecord.completedWeekKey = wasCompleteBefore && previous?.completedWeekKey ? previous.completedWeekKey : getIsoWeekKey();
  } else {
    completeRecord.completedWeekKey = "";
  }
  saveProspectionLocalFollowup(completeRecord);
  prospectionRecords = prospectionRecords.map((item) => item.id === completeRecord.id ? completeRecord : item);
  renderProspectionRecords();
  try {
    await postService({ action: "saveProspection", ...completeRecord });
    prospectionStatus.textContent = "Prospect enregistré.";
    await loadProspectionData();
  } catch (error) {
    prospectionStatus.textContent = "Enregistré sur cet appareil. La synchro Drive sera à vérifier.";
  }
}

function addProspectionRecord() {
  const company = prospectionCompany.value.trim();
  const city = prospectionCity.value.trim();
  if (!company) {
    prospectionStatus.textContent = "Saisissez le nom de l’entreprise.";
    prospectionCompany.focus();
    return;
  }
  let sector = "";
  let userId = currentUser.id;
  let userName = currentUser.name;
  if (currentUser.role === "admin") {
    sector = prospectionSectorSelect?.value || "";
    const match = resolveUserForSector(sector);
    userId = match?.id || currentUser.id;
    userName = match?.name || prospectionUserName(userId);
  } else {
    sector = currentUser.sectors?.[0] || "";
  }
  saveProspectionRecord({ company, city, sector, userId, userName, status: "to_call" });
  prospectionCompany.value = "";
  prospectionCity.value = "";
}

function saveProspectionCard(button) {
  const card = button.closest("[data-prospection-card]");
  const source = prospectionRecords.find((record) => record.id === card?.dataset.prospectionCard);
  if (!source) return;
  const value = (field) => card.querySelector(`[data-prospect-field="${field}"]`)?.value.trim() || "";
  saveProspectionRecord({ id: source.id, userId: source.userId, userName: source.userName, company: source.company, city: source.city, zip: source.zip, sector: source.sector, manager: value("manager"), phone: value("phone"), email: value("email"), status: value("status"), callbackDate: value("callbackDate"), nextAction: value("nextAction"), notes: value("notes") });
}

function dismissProspectionCard(id) {
  const source = prospectionRecords.find((record) => record.id === id);
  if (!source) return;
  if (!confirm(`Retirer définitivement "${source.company}" de la liste des prospects (déjà client) ?`)) return;
  // Suppression définitive : le prospect ne compte pas pour l'objectif hebdomadaire
  // (seul le bouton "Enregistrer" fait progresser l'objectif) et ne réapparaîtra plus,
  // même après un rechargement de la page.
  markProspectionDismissed(id);
  prospectionRecords = prospectionRecords.filter((record) => record.id !== id);
  renderProspectionRecords();
  postService({ action: "deleteProspection", id }).catch(() => {
    // Suppression déjà appliquée localement ; la synchro Drive sera à vérifier si hors ligne.
  });
}

// --- Centrales d'achat (rétroplanning de prospection grands comptes, admin uniquement) ---

function centraleIsDue(record) {
  if (!record.relanceDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(record.relanceDate + "T00:00:00");
  return target.getTime() <= today.getTime();
}

function centraleTodayIso() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function centraleFormatDate(value, short = false) {
  if (!value) return "";
  const parts = String(value).slice(0, 10).split("-");
  if (parts.length !== 3) return value;
  return short ? `${parts[2]}/${parts[1]}` : `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function centraleStatusInfo(record) {
  if (!record?.relanceDate) return { key: "none", label: "Sans relance", long: "Aucune relance prévue", tone: "none" };
  const today = new Date(`${centraleTodayIso()}T12:00:00`);
  const target = new Date(`${record.relanceDate}T12:00:00`);
  const days = Math.round((target - today) / 86400000);
  if (days < 0) return { key: "due", label: `Retard ${Math.abs(days)} j`, long: `Relance en retard de ${Math.abs(days)} j · ${centraleFormatDate(record.relanceDate)}`, tone: "late" };
  if (days === 0) return { key: "due", label: "Aujourd'hui", long: `Relance aujourd'hui · ${centraleFormatDate(record.relanceDate)}`, tone: "today" };
  return { key: "soon", label: centraleFormatDate(record.relanceDate, true), long: `Relance le ${centraleFormatDate(record.relanceDate)} · dans ${days} j`, tone: "soon" };
}

function centraleContacts(record) {
  const contacts = Array.isArray(record?.contacts) ? record.contacts.slice() : [];
  if (record?.contactName && !contacts.some((contact) => (contact.name || "").trim().toLowerCase() === record.contactName.trim().toLowerCase())) {
    contacts.unshift({ id: "primary", name: record.contactName, role: "Contact principal", phone: record.contactPhone || "", email: record.contactEmail || "" });
  }
  return contacts;
}

function centraleEntryTypeLabel(type) {
  return type === "rdv" ? "RDV" : type === "email" ? "E-mail" : type === "note" ? "Note" : "Appel";
}

function renderCentralesRecords() {
  const query = (centralesSearch?.value || "").trim().toLowerCase();
  const counts = { all: centralesRecords.length, due: 0, none: 0 };
  centralesRecords.forEach((record) => {
    const key = centraleStatusInfo(record).key;
    if (key === "due") counts.due += 1;
    if (key === "none") counts.none += 1;
  });
  const dueCount = counts.due;
  renderAdminNotifications();
  if (centralesRelanceCount) centralesRelanceCount.textContent = `${dueCount} à relancer`;
  if (centralesReminderBadge) {
    centralesReminderBadge.textContent = String(dueCount);
    centralesReminderBadge.classList.toggle("is-hidden", dueCount === 0);
  }
  centralesFilters?.querySelectorAll("[data-centrales-filter]").forEach((button) => {
    const key = button.dataset.centralesFilter;
    button.classList.toggle("is-active", key === centralesFilter);
    const counter = button.querySelector("span");
    if (counter) counter.textContent = String(counts[key] || 0);
  });
  const records = centralesRecords.filter((record) => {
    const contacts = centraleContacts(record);
    const matchesQuery = !query || (record.company || "").toLowerCase().includes(query) || contacts.some((contact) => (contact.name || "").toLowerCase().includes(query));
    return matchesQuery && (centralesFilter === "all" || centraleStatusInfo(record).key === centralesFilter);
  }).sort((a, b) => String(a.relanceDate || "9999-12-31").localeCompare(String(b.relanceDate || "9999-12-31")) || String(a.company || "").localeCompare(String(b.company || ""), "fr"));
  if (!selectedCentraleId || !centralesRecords.some((record) => record.id === selectedCentraleId)) selectedCentraleId = records[0]?.id || centralesRecords[0]?.id || "";
  if (!records.length) {
    centralesList.innerHTML = `<div class="centrales-list-empty">Aucune centrale ne correspond.</div>`;
  } else {
    centralesList.innerHTML = records.map((record) => {
      const status = centraleStatusInfo(record);
      const contacts = centraleContacts(record);
      const latest = (record.entries || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0];
      return `<button type="button" class="centrale-list-row ${record.id === selectedCentraleId ? "is-selected" : ""} is-${status.tone}" data-select-centrale="${escapeHtml(record.id)}">
        <span class="centrale-list-heading"><strong>${escapeHtml(record.company || "Sans nom")}</strong><span class="centrale-status-pill is-${status.tone}">${escapeHtml(status.label)}</span></span>
        <span class="centrale-list-contact">${escapeHtml(contacts[0]?.name || "Aucun interlocuteur")}</span>
        <span class="centrale-list-last">${latest ? `Dernier échange ${centraleFormatDate(latest.date)} · ${centraleEntryTypeLabel(latest.type)}` : "Aucun échange"}</span>
      </button>`;
    }).join("");
  }
  renderCentraleDetail();
}

function renderCentraleDetail() {
  if (!centralesDetail) return;
  const record = centralesRecords.find((item) => item.id === selectedCentraleId);
  if (!record) {
    centralesDetail.innerHTML = `<div class="centrales-empty-detail">Sélectionnez une centrale pour afficher sa fiche.</div>`;
    return;
  }
  const status = centraleStatusInfo(record);
  const contacts = centraleContacts(record);
  const entries = (record.entries || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  centralesDetail.innerHTML = `
    <section class="centrale-detail-head">
      <div><h3>${escapeHtml(record.company || "Sans nom")}</h3><p>${contacts[0] ? `${escapeHtml(contacts[0].name || "")}${contacts[0].role ? ` · ${escapeHtml(contacts[0].role)}` : ""}` : "Aucun interlocuteur"}</p></div>
      <div class="centrale-detail-head-actions"><span class="centrale-status-pill is-${status.tone}">${escapeHtml(status.long)}</span><button type="button" data-delete-centrale="${escapeHtml(record.id)}" title="Supprimer la centrale" aria-label="Supprimer ${escapeHtml(record.company || "cette centrale")}">×</button></div>
    </section>
    <div class="centrale-detail-grid" data-centrale-card="${escapeHtml(record.id)}">
      <section class="centrale-history-card">
        <h4>Historique</h4>
        <div class="centrale-composer">
          <div class="centrale-composer-top">
            <div class="centrale-type-switch">${[["appel","Appel"],["email","E-mail"],["rdv","RDV"],["note","Note"]].map(([value,label]) => `<button type="button" class="${centraleDraftType === value ? "is-active" : ""}" data-centrale-draft-type="${value}">${label}</button>`).join("")}</div>
            <input data-centrale-new-entry-date="${escapeHtml(record.id)}" type="date" value="${centraleTodayIso()}" aria-label="Date de l'échange" />
          </div>
          <textarea data-centrale-new-entry-notes="${escapeHtml(record.id)}" rows="3" placeholder="Ce qui a été dit, prochaine étape…"></textarea>
          <div class="centrale-composer-actions"><button class="centrales-primary" type="button" data-add-centrale-entry="${escapeHtml(record.id)}">Ajouter à l'historique</button></div>
        </div>
        <div class="centrale-history-list">${entries.length ? entries.map((entry) => `<article class="centrale-history-entry">
          <div><time>${centraleFormatDate(entry.date)}</time><span class="centrale-entry-type is-${escapeHtml(entry.type || "appel")}">${centraleEntryTypeLabel(entry.type)}</span></div>
          <p>${escapeHtml(entry.notes || "")}</p>
          <button type="button" data-delete-centrale-entry="${escapeHtml(record.id)}" data-entry-id="${escapeHtml(entry.id)}" title="Supprimer" aria-label="Supprimer cette entrée">×</button>
        </article>`).join("") : `<p class="centrale-empty-timeline">Aucun échange enregistré pour l'instant.</p>`}</div>
      </section>
      <aside class="centrale-side-column">
        <section class="centrale-side-card">
          <h4>Prochaine relance</h4>
          <input type="date" data-centrale-relance="${escapeHtml(record.id)}" value="${escapeHtml(record.relanceDate || "")}" aria-label="Date de prochaine relance" />
          <div class="centrale-quick-dates"><button type="button" data-relance-days="7">+1 semaine</button><button type="button" data-relance-days="14">+2 semaines</button><button type="button" data-relance-days="30">+1 mois</button><button type="button" data-relance-clear="1">Aucune</button></div>
        </section>
        <section class="centrale-side-card centrale-contacts-card">
          <div class="centrale-card-title"><h4>Interlocuteurs</h4><button type="button" data-toggle-centrale-contact>${centraleContactFormOpen ? "Annuler" : "+ Ajouter"}</button></div>
          <div class="centrale-contact-list">${contacts.length ? contacts.map((contact) => `<article class="centrale-contact-item"><div><strong>${escapeHtml(contact.name || "Sans nom")}</strong>${contact.id !== "primary" ? `<button type="button" data-delete-centrale-contact="${escapeHtml(record.id)}" data-contact-id="${escapeHtml(contact.id)}" aria-label="Retirer cet interlocuteur">×</button>` : ""}</div><span>${escapeHtml(contact.role || "Rôle non renseigné")}</span>${contact.phone ? `<a href="tel:${escapeHtml(contact.phone)}">${escapeHtml(contact.phone)}</a>` : `<em>Téléphone non renseigné</em>`}${contact.email ? `<a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a>` : `<em>E-mail non renseigné</em>`}</article>`).join("") : `<p class="centrale-empty-timeline">Aucun interlocuteur enregistré.</p>`}</div>
          ${centraleContactFormOpen ? `<div class="centrale-contact-form"><input data-centrale-new-contact-name="${escapeHtml(record.id)}" placeholder="Prénom Nom" /><input data-centrale-new-contact-role="${escapeHtml(record.id)}" placeholder="Rôle (Acheteur, Directeur…)" /><input data-centrale-new-contact-phone="${escapeHtml(record.id)}" inputmode="tel" placeholder="06 00 00 00 00" /><input data-centrale-new-contact-email="${escapeHtml(record.id)}" inputmode="email" placeholder="contact@centrale.fr" /><button class="centrales-dark-button" type="button" data-add-centrale-contact="${escapeHtml(record.id)}">Ajouter l'interlocuteur</button></div>` : ""}
        </section>
      </aside>
    </div>`;
}

async function loadCentralesData() {
  if (!currentUser || currentUser.role !== "admin") return;
  centralesStatus.textContent = "Chargement…";
  try {
    const result = await postService({ action: "getCentralesData" });
    centralesRecords = Array.isArray(result.records) ? result.records : [];
    if (!selectedCentraleId || !centralesRecords.some((record) => record.id === selectedCentraleId)) selectedCentraleId = centralesRecords[0]?.id || "";
    centralesStatus.textContent = "";
    renderCentralesRecords();
  } catch (error) {
    centralesStatus.textContent = error?.message || "Impossible de charger les centrales pour le moment.";
  }
}

function toggleCentralesNewForm(show) {
  centralesNewForm?.classList.toggle("is-hidden", !show);
  if (show) requestAnimationFrame(() => centralesNewCompany?.focus());
}

async function submitNewCentrale() {
  if (centralesBusy) return;
  const company = centralesNewCompany.value.trim().toLocaleUpperCase("fr-FR");
  if (!company) {
    centralesStatus.textContent = "Saisissez le nom de la centrale.";
    centralesNewCompany.focus();
    return;
  }
  centralesBusy = true;
  centralesNewSubmit?.setAttribute("disabled", "disabled");
  centralesStatus.textContent = "Création…";
  try {
    const result = await postService({
      action: "saveCentraleRecord",
      company,
      contactName: centralesNewContactName.value.trim(),
      contactPhone: centralesNewContactPhone.value.trim(),
      contactEmail: centralesNewContactEmail.value.trim(),
    });
    centralesNewCompany.value = "";
    centralesNewContactName.value = "";
    centralesNewContactPhone.value = "";
    centralesNewContactEmail.value = "";
    selectedCentraleId = result?.record?.id || result?.id || selectedCentraleId;
    centralesFilter = "all";
    toggleCentralesNewForm(false);
    centralesStatus.textContent = "Centrale créée.";
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    centralesNewSubmit?.removeAttribute("disabled");
    await loadCentralesData();
    const createdRecord = centralesRecords.find((record) => (record.company || "").trim().toLocaleUpperCase("fr-FR") === company);
    if (createdRecord) {
      selectedCentraleId = createdRecord.id;
      renderCentralesRecords();
    }
    centralesBusy = false;
  }
}

async function saveCentraleCard(button) {
  if (centralesBusy) return;
  const card = button.closest("[data-centrale-card]");
  const id = card?.dataset.centraleCard;
  const source = centralesRecords.find((record) => record.id === id);
  if (!source) return;
  const value = (field) => card.querySelector(`[data-centrale-field="${field}"]`)?.value.trim() || "";
  centralesBusy = true;
  button.setAttribute("disabled", "disabled");
  centralesStatus.textContent = "Enregistrement…";
  try {
    await postService({
      action: "saveCentraleRecord",
      id,
      company: source.company,
      contactName: value("contactName"),
      contactPhone: value("contactPhone"),
      contactEmail: value("contactEmail"),
      relanceDate: value("relanceDate"),
    });
    centralesStatus.textContent = "Fiche enregistrée.";
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    await loadCentralesData();
    centralesBusy = false;
  }
}

async function addCentraleEntryFromCard(button) {
  if (centralesBusy) return;
  const id = button.dataset.addCentraleEntry;
  const card = button.closest("[data-centrale-card]");
  const date = card?.querySelector(`[data-centrale-new-entry-date="${id}"]`)?.value || "";
  const type = centraleDraftType || "appel";
  const notes = card?.querySelector(`[data-centrale-new-entry-notes="${id}"]`)?.value.trim() || "";
  if (!date) {
    centralesStatus.textContent = "Choisissez une date pour cette entrée.";
    return;
  }
  if (!notes) {
    centralesStatus.textContent = "Saisissez une note avant de l'ajouter à l'historique.";
    card?.querySelector(`[data-centrale-new-entry-notes="${id}"]`)?.focus();
    return;
  }
  centralesBusy = true;
  button.setAttribute("disabled", "disabled");
  centralesStatus.textContent = "Ajout à l'historique…";
  try {
    await postService({ action: "addCentraleEntry", id, date, type, notes });
    centralesStatus.textContent = "Historique mis à jour.";
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    await loadCentralesData();
    centralesBusy = false;
  }
}

async function deleteCentraleEntryFromCard(button) {
  if (centralesBusy) return;
  const id = button.dataset.deleteCentraleEntry;
  const entryId = button.dataset.entryId;
  if (!confirm("Supprimer cette entrée de l'historique ?")) return;
  centralesBusy = true;
  try {
    await postService({ action: "deleteCentraleEntry", id, entryId });
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    await loadCentralesData();
    centralesBusy = false;
  }
}

async function addCentraleContactFromCard(button) {
  if (centralesBusy) return;
  const id = button.dataset.addCentraleContact;
  const card = button.closest("[data-centrale-card]");
  const name = card?.querySelector(`[data-centrale-new-contact-name="${id}"]`)?.value.trim() || "";
  const role = card?.querySelector(`[data-centrale-new-contact-role="${id}"]`)?.value.trim() || "";
  const phone = card?.querySelector(`[data-centrale-new-contact-phone="${id}"]`)?.value.trim() || "";
  const email = card?.querySelector(`[data-centrale-new-contact-email="${id}"]`)?.value.trim() || "";
  if (!name) {
    centralesStatus.textContent = "Saisissez le nom de l'interlocuteur.";
    return;
  }
  centralesBusy = true;
  button.setAttribute("disabled", "disabled");
  centralesStatus.textContent = "Ajout de l'interlocuteur…";
  try {
    await postService({ action: "addCentraleContact", id, name, role, phone, email, relanceDate: "" });
    centralesStatus.textContent = "Interlocuteur ajouté.";
    centraleContactFormOpen = false;
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    await loadCentralesData();
    centralesBusy = false;
  }
}

async function deleteCentraleContactFromCard(button) {
  if (centralesBusy) return;
  const id = button.dataset.deleteCentraleContact;
  const contactId = button.dataset.contactId;
  if (!confirm("Supprimer cet interlocuteur ?")) return;
  centralesBusy = true;
  try {
    await postService({ action: "deleteCentraleContact", id, contactId });
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    await loadCentralesData();
    centralesBusy = false;
  }
}

async function deleteCentraleRecordCard(id) {
  if (centralesBusy) return;
  const source = centralesRecords.find((record) => record.id === id);
  if (!source) return;
  if (!confirm(`Supprimer définitivement la fiche "${source.company}" et tout son historique ?`)) return;
  centralesBusy = true;
  // Suppression optimiste : on retire la fiche de l'affichage tout de suite au lieu
  // d'attendre la reponse serveur, pour eviter la double attente (delete + resync).
  centralesRecords = centralesRecords.filter((record) => record.id !== id);
  renderCentralesRecords();
  centralesStatus.textContent = "Suppression en cours…";
  try {
    await postService({ action: "deleteCentraleRecord", id });
    centralesStatus.textContent = "Fiche supprimée.";
  } catch (error) {
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en arrière-plan…";
  } finally {
    centralesBusy = false;
  }
  // Resynchronisation en arriere-plan (ne bloque plus l'interface) : remet la fiche
  // si la suppression a en realite echoue cote serveur.
  loadCentralesData();
}

async function saveCentraleRelance(id, relanceDate) {
  if (centralesBusy) return;
  const source = centralesRecords.find((record) => record.id === id);
  if (!source) return;
  const previous = source.relanceDate || "";
  source.relanceDate = relanceDate;
  renderCentralesRecords();
  centralesBusy = true;
  centralesStatus.textContent = "Enregistrement de la relance…";
  try {
    await postService({ action: "saveCentraleRecord", id, company: source.company, contactName: source.contactName || "", contactPhone: source.contactPhone || "", contactEmail: source.contactEmail || "", relanceDate });
    centralesStatus.textContent = "Relance enregistrée.";
  } catch (error) {
    source.relanceDate = previous;
    renderCentralesRecords();
    centralesStatus.textContent = (error?.message || "Le serveur met du temps à répondre.") + " Vérification en cours…";
  } finally {
    centralesBusy = false;
  }
}

centralesAddButton?.addEventListener("click", () => toggleCentralesNewForm(centralesNewForm?.classList.contains("is-hidden")));
centralesNewCancel?.addEventListener("click", () => toggleCentralesNewForm(false));
centralesNewSubmit?.addEventListener("click", submitNewCentrale);
centralesNewCompany?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    submitNewCentrale();
  }
});
centralesSearch?.addEventListener("input", renderCentralesRecords);
centralesFilters?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-centrales-filter]");
  if (!button) return;
  centralesFilter = button.dataset.centralesFilter || "all";
  renderCentralesRecords();
});
centralesList?.addEventListener("click", (event) => {
  const selectButton = event.target.closest("[data-select-centrale]");
  if (!selectButton) return;
  selectedCentraleId = selectButton.dataset.selectCentrale || "";
  centraleContactFormOpen = false;
  renderCentralesRecords();
});
centralesDetail?.addEventListener("click", (event) => {
  const deleteRecordButton = event.target.closest("[data-delete-centrale]");
  if (deleteRecordButton) return void deleteCentraleRecordCard(deleteRecordButton.dataset.deleteCentrale);
  const deleteEntryButton = event.target.closest("[data-delete-centrale-entry]");
  if (deleteEntryButton) {
    event.preventDefault();
    event.stopPropagation();
    deleteCentraleEntryFromCard(deleteEntryButton);
    return;
  }
  const addEntryButton = event.target.closest("[data-add-centrale-entry]");
  if (addEntryButton) {
    addCentraleEntryFromCard(addEntryButton);
    return;
  }
  const typeButton = event.target.closest("[data-centrale-draft-type]");
  if (typeButton) {
    centraleDraftType = typeButton.dataset.centraleDraftType || "appel";
    renderCentraleDetail();
    return;
  }
  const toggleContactButton = event.target.closest("[data-toggle-centrale-contact]");
  if (toggleContactButton) {
    centraleContactFormOpen = !centraleContactFormOpen;
    renderCentraleDetail();
    if (centraleContactFormOpen) requestAnimationFrame(() => centralesDetail.querySelector("[data-centrale-new-contact-name]")?.focus());
    return;
  }
  const deleteContactButton = event.target.closest("[data-delete-centrale-contact]");
  if (deleteContactButton) {
    event.preventDefault();
    event.stopPropagation();
    deleteCentraleContactFromCard(deleteContactButton);
    return;
  }
  const addContactButton = event.target.closest("[data-add-centrale-contact]");
  if (addContactButton) {
    addCentraleContactFromCard(addContactButton);
    return;
  }
  const quickDateButton = event.target.closest("[data-relance-days]");
  if (quickDateButton) {
    const target = new Date(`${centraleTodayIso()}T12:00:00`);
    target.setDate(target.getDate() + Number(quickDateButton.dataset.relanceDays || 0));
    saveCentraleRelance(selectedCentraleId, target.toISOString().slice(0, 10));
    return;
  }
  if (event.target.closest("[data-relance-clear]")) saveCentraleRelance(selectedCentraleId, "");
});
centralesDetail?.addEventListener("change", (event) => {
  const input = event.target.closest("[data-centrale-relance]");
  if (input) saveCentraleRelance(input.dataset.centraleRelance, input.value || "");
});

function exportProspectionRecords() {
  const rows = [["Commercial", "Secteur", "Entreprise", "Code postal", "Ville", "Dirigeant", "Téléphone", "E-mail", "Réponse", "Date relance", "Prochaine action", "Notes", "À vérifier"]];
  getVisibleProspectionRecords().forEach((record) => rows.push([
    record.userName || prospectionUserName(record.userId), record.sector || "", record.company, record.zip || "", record.city || "", record.manager || "", record.phone || "", record.email || "", prospectionStatusLabel(record.status), record.callbackDate || "", record.nextAction || "", record.notes || "", record.reviewNote || "",
  ]));
  downloadCsv(`prospection-${prospectionWeekKey || "export"}.csv`, rows);
}

function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if ((char === ";" || char === ",") && !quoted) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function importedProspectValue(row, names) {
  const wanted = names.map(normalize);
  const found = Object.entries(row).find(([key]) => wanted.includes(normalize(key)));
  return found ? String(found[1] || "").trim() : "";
}

function assignImportedProspect(row, index) {
  const company = importedProspectValue(row, ["Entreprise", "Nom du magasin", "Prospect", "Client"]);
  if (!company) return null;
  const sector = importedProspectValue(row, ["Secteur"]);
  const userName = importedProspectValue(row, ["Commercial"]);
  const user = prospectionUsers.find((item) => normalize(item.name) === normalize(userName));
  return normalizeProspectionRecord({
    id: `import-${Date.now()}-${index}`,
    company,
    zip: importedProspectValue(row, ["Code postal", "CP", "Zip"]),
    city: importedProspectValue(row, ["Ville"]),
    phone: importedProspectValue(row, ["Téléphone", "Telephone", "Tel"]),
    email: importedProspectValue(row, ["Email", "E-mail", "Adresse mail"]),
    manager: importedProspectValue(row, ["Contact", "Dirigeant", "Nom+prénom"]),
    sector,
    userId: user?.id || (currentUser?.role === "admin" && prospectionCommercialFilter.value !== "all" ? prospectionCommercialFilter.value : currentUser?.id),
    userName: user?.name || userName || prospectionUserName(currentUser?.id),
    notes: importedProspectValue(row, ["Commentaire", "Notes"]),
    status: "to_call",
    source: "Import CSV",
  });
}

async function importProspectionFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  const linesCsv = text.split(/\r?\n/).filter((line) => line.trim());
  if (linesCsv.length < 2) {
    prospectionStatus.textContent = "Fichier import vide ou illisible.";
    return;
  }
  const headers = parseCsvLine(linesCsv[0]).map((cell) => cell.replace(/^\uFEFF/, ""));
  const imported = linesCsv.slice(1).map((line, index) => {
    const cells = parseCsvLine(line);
    const row = Object.fromEntries(headers.map((header, cellIndex) => [header, cells[cellIndex] || ""]));
    return assignImportedProspect(row, index);
  }).filter(Boolean);
  imported.forEach(saveProspectionLocalFollowup);
  prospectionRecords = mergeProspectionRecords(imported);
  prospectionStatus.textContent = `${imported.length} prospect${imported.length > 1 ? "s" : ""} importé${imported.length > 1 ? "s" : ""} localement.`;
  renderProspectionRecords();
  event.target.value = "";
}

const erosionReasonOptions = ["Prix concurrent", "Produit concurrent déjà implanté", "Accord national / référencement concurrent", "Problème de qualité", "Produit plus adapté chez le concurrent", "Client ne consomme plus ce produit", "Changement de fournisseur", "Rupture / problème de disponibilité", "Mauvaise connaissance de notre gamme", "Client perdu", "Baisse d’activité du client", "Inconnue", "Autre"];

function erosionPercent(current, previous) {
  if (!previous) return current > 0 ? 1 : 0;
  return (current - previous) / previous;
}

function erosionPriority(loss) {
  const amount = Math.abs(Number(loss) || 0);
  if (amount > 5000) return { key: "critical", label: "Priorité critique" };
  if (amount >= 2000) return { key: "high", label: "Priorité haute" };
  if (amount >= 500) return { key: "medium", label: "Priorité moyenne" };
  return { key: "low", label: "Priorité faible" };
}

function buildAntiErosionClients() {
  const grouped = new Map();
  getCommercialStatsRows().forEach((row) => {
    const key = normalize(row.clientCode || row.clientName || "");
    if (!key) return;
    if (!grouped.has(key)) grouped.set(key, {
      key, clientName: row.clientName, clientCode: row.clientCode, sector: row.sector,
      commercialName: row.commercialName || row.sector || "Non attribué", caN: 0, caPrevious: 0, products: [],
    });
    const client = grouped.get(key);
    const caN = Number(row.ca2026) || 0;
    const caPrevious = Number(row.ca2025) || 0;
    const quantityN = Number(row.quantity2026) || 0;
    const quantityPrevious = Number(row.quantity2025) || 0;
    client.caN += caN;
    client.caPrevious += caPrevious;
    client.products.push({
      reference: row.articleCode || "", designation: row.articleName || "Article sans désignation",
      family: row.family || "Famille non renseignée", quantityN, quantityPrevious,
      caN, caPrevious, gapQuantity: quantityN - quantityPrevious, gapCa: caN - caPrevious,
      evolution: erosionPercent(caN, caPrevious),
    });
  });
  return [...grouped.values()].map((client) => {
    client.gapCa = client.caN - client.caPrevious;
    client.loss = Math.max(0, -client.gapCa);
    client.evolution = erosionPercent(client.caN, client.caPrevious);
    client.products.sort((a, b) => a.gapCa - b.gapCa);
    const familyLosses = new Map();
    client.products.forEach((product) => {
      if (product.gapCa < 0) familyLosses.set(product.family, (familyLosses.get(product.family) || 0) + Math.abs(product.gapCa));
    });
    client.mainFamily = [...familyLosses.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "Non identifiée";
    client.priority = erosionPriority(client.loss);
    return client;
  }).filter((client) => client.gapCa < 0).sort((a, b) => b.loss - a.loss);
}

function antiErosionFilteredClients() {
  const commercial = document.querySelector("#erosionCommercialFilter")?.value || "all";
  const sector = document.querySelector("#erosionSectorFilter")?.value || "all";
  const query = normalize(document.querySelector("#erosionClientFilter")?.value || "");
  const family = document.querySelector("#erosionFamilyFilter")?.value || "all";
  const reference = normalize(document.querySelector("#erosionReferenceFilter")?.value || "");
  const minimumPercent = Number(document.querySelector("#erosionPercentFilter")?.value) || 0;
  const minimumAmount = Number(document.querySelector("#erosionAmountFilter")?.value) || 0;
  return buildAntiErosionClients().filter((client) => {
    if (commercial !== "all" && client.commercialName !== commercial) return false;
    if (sector !== "all" && client.sector !== sector) return false;
    if (query && !normalize(`${client.clientName} ${client.clientCode}`).includes(query)) return false;
    if (Math.abs(client.evolution * 100) < minimumPercent || client.loss < minimumAmount) return false;
    if (family !== "all" && !client.products.some((product) => product.family === family && product.gapCa < 0)) return false;
    if (reference && !client.products.some((product) => normalize(`${product.reference} ${product.designation}`).includes(reference) && product.gapCa < 0)) return false;
    return true;
  });
}

function populateAntiErosionFilters(clients) {
  const fill = (selector, values, allLabel) => {
    const select = document.querySelector(selector);
    if (!select) return;
    const current = select.value || "all";
    select.innerHTML = `<option value="all">${escapeHtml(allLabel)}</option>` + [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")).map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
    if ([...select.options].some((option) => option.value === current)) select.value = current;
  };
  fill("#erosionCommercialFilter", clients.map((client) => client.commercialName), "Tous les commerciaux");
  fill("#erosionSectorFilter", clients.map((client) => client.sector), "Tous les secteurs");
  fill("#erosionFamilyFilter", clients.flatMap((client) => client.products.map((product) => product.family)), "Toutes les familles");
}

function renderAntiErosionKpis(clients) {
  const container = document.querySelector("#erosionKpis");
  if (!container) return;
  const totalLoss = clients.reduce((sum, client) => sum + client.loss, 0);
  const visibleKeys = new Set(clients.map((client) => client.key));
  const requests = antiErosionRequests.filter((item) => visibleKeys.has(normalize(item.clientCode || item.clientName || "")) || currentUser?.role === "admin");
  const accepted = requests.filter((item) => ["Acceptée", "Offre créée", "Offre transmise au client", "Gagnée"].includes(item.status)).length;
  const recovered = requests.filter((item) => item.status === "Gagnée").reduce((sum, item) => sum + (Number(item.recoveredRevenue) || 0), 0);
  const successRate = requests.length ? Math.round((requests.filter((item) => item.status === "Gagnée").length / requests.length) * 100) : 0;
  const values = [["CA total en érosion", formatter.format(totalLoss)], ["Clients en baisse", formatNumber(clients.length)], ["Potentiel récupérable", formatter.format(totalLoss)], ["Demandes envoyées", formatNumber(requests.length)], ["Opérations acceptées", formatNumber(accepted)], ["CA récupéré", formatter.format(recovered)], ["Taux de réussite", `${successRate} %`]];
  container.innerHTML = values.map(([label, value]) => `<article><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join("");
}

function renderAntiErosionDirector(clients) {
  const dashboard = document.querySelector("#erosionDirectorDashboard");
  const rankings = document.querySelector("#erosionRankings");
  if (!dashboard || !rankings) return;
  dashboard.classList.remove("is-hidden");
  const viewLabel = document.querySelector("#erosionDashboardLabel");
  const viewTitle = document.querySelector("#erosionDashboardTitle");
  if (viewLabel) viewLabel.textContent = currentUser?.role === "admin" ? "Vue directeur commercial" : "Vue de votre secteur";
  if (viewTitle) viewTitle.textContent = currentUser?.role === "admin" ? "Pilotage global" : `Pilotage ${currentUser?.sectors?.join(" + ") || "commercial"}`;
  const aggregate = (entries, keyFn, valueFn) => {
    const map = new Map();
    entries.forEach((entry) => map.set(keyFn(entry), (map.get(keyFn(entry)) || 0) + valueFn(entry)));
    return [...map.entries()].filter(([key]) => key).sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  const products = clients.flatMap((client) => client.products.filter((product) => product.gapCa < 0));
  const blocks = [
    ["Top 10 clients en érosion", clients.slice(0, 10).map((item) => [item.clientName, item.loss])],
    ["Top 10 produits responsables", aggregate(products, (item) => `${item.reference} · ${item.designation}`, (item) => Math.abs(item.gapCa))],
    ["Top 10 familles en baisse", aggregate(products, (item) => item.family, (item) => Math.abs(item.gapCa))],
    ["Top secteurs en érosion", aggregate(clients, (item) => item.sector, (item) => item.loss)],
  ];
  rankings.innerHTML = blocks.map(([title, rows]) => `<article><h4>${escapeHtml(title)}</h4>${rows.length ? rows.map(([label, value], index) => `<div><span><b>${index + 1}</b>${escapeHtml(label)}</span><strong>-${escapeHtml(formatWholeCurrency(value))}</strong></div>`).join("") : '<p class="dashboard-empty">Aucune donnée.</p>'}</article>`).join("");
}

function renderAntiErosionDetail(client) {
  const detail = document.querySelector("#erosionDetail");
  if (!detail) return;
  if (!client) {
    detail.innerHTML = '<div class="erosion-empty"><strong>Sélectionnez un client</strong><span>Vous verrez les produits qui expliquent sa baisse et l’action recommandée.</span></div>';
    return;
  }
  const losses = client.products.filter((product) => product.gapCa < 0);
  detail.innerHTML = `
    <div class="erosion-detail-head"><div><p class="step">Analyse produit</p><h3>${escapeHtml(client.clientName)}</h3><span>${escapeHtml(client.clientCode)} · ${escapeHtml(client.sector)}</span></div><span class="erosion-priority is-${client.priority.key}">${escapeHtml(client.priority.label)}</span></div>
    <div class="erosion-loss-summary"><span>Perte client <strong>-${escapeHtml(formatWholeCurrency(client.loss))}</strong></span><span>Évolution <strong>${escapeHtml(formatEvolutionPercent(client.evolution))}</strong></span></div>
    <div class="erosion-source"><span>Principale source d’érosion</span><strong>${escapeHtml(client.mainFamily)}</strong></div>
    <div class="erosion-product-list">${losses.map((product, index) => `
      <article class="erosion-product">
        <div class="erosion-product-title"><span class="client360-rank">${index + 1}</span><div><strong>${escapeHtml(product.reference)}</strong><span>${escapeHtml(product.designation)}</span><small>${escapeHtml(product.family)}</small></div><b>-${escapeHtml(formatWholeCurrency(Math.abs(product.gapCa)))}</b></div>
        <div class="erosion-product-metrics"><span><small>Qté N-1</small><strong>${escapeHtml(formatNumber(product.quantityPrevious))}</strong></span><span><small>Qté N</small><strong>${escapeHtml(formatNumber(product.quantityN))}</strong></span><span><small>Écart Qté</small><strong>${escapeHtml(formatNumberDelta(product.gapQuantity))}</strong></span><span><small>CA N-1</small><strong>${escapeHtml(formatWholeCurrency(product.caPrevious))}</strong></span><span><small>CA N</small><strong>${escapeHtml(formatWholeCurrency(product.caN))}</strong></span><span><small>Évolution</small><strong>${escapeHtml(formatEvolutionPercent(product.evolution))}</strong></span></div>
        <button type="button" class="erosion-study-button" data-erosion-study="${index}">Demander une étude commerciale</button>
      </article>`).join("") || '<div class="dashboard-empty">Aucun produit en baisse identifié.</div>'}</div>`;
  detail.querySelectorAll("[data-erosion-study]").forEach((button) => button.addEventListener("click", () => openAntiErosionRequest(client, losses[Number(button.dataset.erosionStudy)])));
}

function renderAntiErosionClients() {
  const allClientsErosion = buildAntiErosionClients();
  populateAntiErosionFilters(allClientsErosion);
  const clients = antiErosionFilteredClients();
  const list = document.querySelector("#erosionClientList");
  const count = document.querySelector("#erosionResultCount");
  if (count) count.textContent = `${clients.length} client${clients.length > 1 ? "s" : ""}`;
  if (list) list.innerHTML = clients.length ? clients.map((client) => `
    <button type="button" class="erosion-client${antiErosionSelectedClient === client.key ? " is-active" : ""}" data-erosion-client="${escapeHtml(client.key)}">
      <span class="erosion-priority is-${client.priority.key}">${escapeHtml(client.priority.label.replace("Priorité ", ""))}</span>
      <strong>${escapeHtml(client.clientName)}</strong><small>${escapeHtml(client.clientCode)} · ${escapeHtml(client.sector)}</small>
      <span class="erosion-client-loss"><b>-${escapeHtml(formatWholeCurrency(client.loss))}</b><em>${escapeHtml(formatEvolutionPercent(client.evolution))}</em></span>
      <span class="erosion-client-cause">Source : ${escapeHtml(client.mainFamily)}</span>
    </button>`).join("") : '<div class="erosion-empty"><strong>Aucun client avec ces critères</strong><span>Réduisez les seuils ou actualisez les données Drive.</span></div>';
  list?.querySelectorAll("[data-erosion-client]").forEach((button) => button.addEventListener("click", () => {
    antiErosionSelectedClient = button.dataset.erosionClient;
    renderAntiErosionClients();
  }));
  const selected = clients.find((client) => client.key === antiErosionSelectedClient) || clients[0];
  antiErosionSelectedClient = selected?.key || "";
  renderAntiErosionDetail(selected);
  renderAntiErosionKpis(clients);
  renderAntiErosionDirector(clients);
  const badge = document.querySelector("#erosionSourceBadge");
  if (badge) badge.textContent = clientArticleStats360?.sourceFile ? `Drive · ${clientArticleStats360.sourceFile}` : "Drive";
}

function openAntiErosionRequest(client, product) {
  antiErosionSelectedProduct = { client, product };
  const context = document.querySelector("#erosionRequestContext");
  if (context) context.innerHTML = `<strong>${escapeHtml(client.clientName)}</strong><span>${escapeHtml(client.clientCode)} · ${escapeHtml(client.commercialName)} · ${escapeHtml(client.sector)}</span><strong>${escapeHtml(product.reference)} · ${escapeHtml(product.designation)}</strong><span>Qté ${escapeHtml(formatNumber(product.quantityPrevious))} → ${escapeHtml(formatNumber(product.quantityN))} · perte estimée : ${escapeHtml(formatWholeCurrency(Math.abs(product.gapCa)))}</span>`;
  document.querySelector("#erosionComment").value = "";
  document.querySelector("#erosionReason").value = "Inconnue";
  const status = document.querySelector("#erosionRequestStatus");
  if (status) { status.textContent = ""; status.className = "tarif-send-status"; }
  document.querySelector("#erosionRequestDialog")?.showModal();
}

async function submitAntiErosionRequest(event) {
  event.preventDefault();
  if (!antiErosionSelectedProduct) return;
  const { client, product } = antiErosionSelectedProduct;
  const payload = {
    id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: "À étudier",
    commercialId: currentUser?.id || "", commercialName: currentUser?.name || client.commercialName,
    sector: client.sector, clientName: client.clientName, clientCode: client.clientCode,
    productReference: product.reference, productName: product.designation, family: product.family,
    quantityPrevious: product.quantityPrevious, quantityN: product.quantityN, caPrevious: product.caPrevious, caN: product.caN,
    estimatedLoss: Math.abs(product.gapCa), reason: document.querySelector("#erosionReason").value,
    comment: document.querySelector("#erosionComment").value.trim(), historyAvailable: true,
  };
  const status = document.querySelector("#erosionRequestStatus");
  const button = document.querySelector("#erosionRequestSend");
  button.disabled = true;
  status.textContent = "Envoi au directeur commercial…";
  try {
    const result = await postService({ action: "createAntiErosionRequest", request: JSON.stringify(payload) });
    antiErosionRequests = Array.isArray(result.requests) ? result.requests : [payload, ...antiErosionRequests];
    status.textContent = "Demande envoyée et enregistrée.";
    status.classList.add("is-success");
    renderAntiErosionRequests();
    renderAntiErosionClients();
    window.setTimeout(() => document.querySelector("#erosionRequestDialog")?.close(), 700);
  } catch (error) {
    status.textContent = error.message || "Impossible d’envoyer la demande.";
    status.classList.add("is-error");
  } finally { button.disabled = false; }
}

async function updateAntiErosionRequest(id, changes) {
  try {
    const result = await postService({ action: "updateAntiErosionRequest", id, changes: JSON.stringify(changes) });
    antiErosionRequests = Array.isArray(result.requests) ? result.requests : antiErosionRequests.map((item) => item.id === id ? { ...item, ...changes } : item);
    renderAntiErosionRequests();
    renderAntiErosionClients();
  } catch (error) { window.alert(error.message || "Mise à jour impossible."); }
}

function renderAntiErosionRequests() {
  const list = document.querySelector("#erosionRequestList");
  const count = document.querySelector("#erosionRequestCount");
  if (!list || !count) return;
  count.textContent = `${antiErosionRequests.length} demande${antiErosionRequests.length > 1 ? "s" : ""}`;
  const statuses = ["À étudier", "En attente d’informations", "Acceptée", "Refusée", "Offre créée", "Offre transmise au client", "Gagnée", "Perdue"];
  list.innerHTML = antiErosionRequests.length ? antiErosionRequests.map((item) => `
    <article class="erosion-request-card"><div><span class="erosion-request-status">${escapeHtml(item.status || "À étudier")}</span><strong>${escapeHtml(item.clientName)} · ${escapeHtml(item.productReference)}</strong><small>${escapeHtml(item.commercialName || item.sector)} · ${escapeHtml(new Date(item.createdAt).toLocaleDateString("fr-FR"))} · perte ${escapeHtml(formatWholeCurrency(item.estimatedLoss))}</small><p>${escapeHtml(item.reason || "Inconnue")} — ${escapeHtml(item.comment || "")}</p></div>${currentUser?.role === "admin" ? `<label>Décision<select data-erosion-status="${escapeHtml(item.id)}">${statuses.map((status) => `<option${status === item.status ? " selected" : ""}>${escapeHtml(status)}</option>`).join("")}</select></label>` : ""}</article>`).join("") : '<div class="dashboard-empty">Aucune demande envoyée.</div>';
  list.querySelectorAll("[data-erosion-status]").forEach((select) => select.addEventListener("change", () => updateAntiErosionRequest(select.dataset.erosionStatus, { status: select.value, decisionDate: new Date().toISOString() })));
}

async function loadAntiErosion(force = false) {
  if (!currentSessionToken) return;
  const period = document.querySelector("#erosionPeriod");
  if (period) period.textContent = "Actualisation des données client / produit…";
  try {
    if (force || !clientArticleStats360?.available) {
      await loadClientArticleStatsFromDrive({ throwOnError: true, force });
    }
    try {
      const result = await postService({ action: "getAntiErosionRequests" });
      antiErosionRequests = Array.isArray(result.requests) ? result.requests : [];
    } catch (error) { antiErosionRequests = []; }
    antiErosionLoaded = true;
    if (period) period.textContent = `Même période N / N-1 · données actualisées ${clientArticleStats360?.updatedAt || "depuis Drive"}`;
    renderAntiErosionClients();
    renderAntiErosionRequests();
  } catch (error) {
    if (period) period.textContent = error.message || "Données anti-érosion indisponibles.";
  }
}

function deliveredReferencesByClient() {
  const result = new Map();
  deliveryOrderHistory.forEach((order) => {
    const key = normalize(order.clientCode || order.clientName || "");
    if (!key) return;
    if (!result.has(key)) result.set(key, new Set());
    const lines = order.lines || order.products || order.items || [];
    lines.forEach((line) => result.get(key).add(normalize(line.reference || line.ref || line.articleCode || "")));
  });
  return result;
}

function setActiveTab(tabName) {
  setTabletMenuOpen(false);
  const showTutorial = tabName === "tutorial";
  const showHome = tabName === "home";
  const showClient360 = tabName === "client360";
  const showStats = tabName === "stats";
  const showAntiErosion = tabName === "antiErosion";
  const showOrder = tabName === "order";
  const showHistory = tabName === "history";
  const showQuote = tabName === "quote";
  const showSample = tabName === "sample";
  const showExpenses = tabName === "expenses";
  const showNotes = tabName === "notes";
  const showTour = tabName === "tour";
  const showRelance = tabName === "relance";
  const showGuide = tabName === "guide";
  const showBacklog = tabName === "backlog";
  const showPrenet = tabName === "prenet";
  const showTarif = tabName === "tarif";
  const showPromotion = tabName === "promotion";
  const showProspection = tabName === "prospection";
  const showProblem = tabName === "problem";
  const showAdmin = tabName === "admin";
  const showAdminChecking = tabName === "adminChecking";
  const showAdminExecutiveExpenses = tabName === "adminExecutiveExpenses";
  const showAdminPrenet = tabName === "adminPrenet";
  const showAdminPurchase = tabName === "adminPurchase";
  const showAdminDirection = tabName === "adminDirection";
  const showAdminRupture = tabName === "adminRupture";
  const showAdminStock = tabName === "adminStock";
  const showAdminCentrales = tabName === "adminCentrales";
  const showAdminOffrePrix = tabName === "adminOffrePrix";
  const showAdminOrder = tabName === "adminOrder";
  tutorialTab?.classList.toggle("is-active", showTutorial);
  homeTab.classList.toggle("is-active", showHome);
  client360Tab.classList.toggle("is-active", showClient360);
  statsTab.classList.toggle("is-active", showStats);
  antiErosionTab?.classList.toggle("is-active", showAntiErosion);
  orderTab.classList.toggle("is-active", showOrder);
  historyTab?.classList.toggle("is-active", showHistory);
  quoteTab.classList.toggle("is-active", showQuote);
  sampleTab.classList.toggle("is-active", showSample);
  expensesTab.classList.toggle("is-active", showExpenses);
  notesTab.classList.toggle("is-active", showNotes);
  tourTab.classList.toggle("is-active", showTour);
  relanceTab?.classList.toggle("is-active", showRelance);
  guideTab?.classList.toggle("is-active", showGuide);
  backlogTab.classList.toggle("is-active", showBacklog);
  prenetTab.classList.toggle("is-active", showPrenet);
  tarifTab.classList.toggle("is-active", showTarif);
  promotionTab.classList.toggle("is-active", showPromotion);
  prospectionTab.classList.toggle("is-active", showProspection);
  problemTab?.classList.toggle("is-active", showProblem);
  adminTab.classList.toggle("is-active", showAdmin);
  adminCheckingTab.classList.toggle("is-active", showAdminChecking);
  adminExecutiveExpensesTab?.classList.toggle("is-active", showAdminExecutiveExpenses);
  adminPrenetTab.classList.toggle("is-active", showAdminPrenet);
  adminPurchaseTab.classList.toggle("is-active", showAdminPurchase);
  adminDirectionTab?.classList.toggle("is-active", showAdminDirection);
  adminRuptureTab?.classList.toggle("is-active", showAdminRupture);
  adminStockTab?.classList.toggle("is-active", showAdminStock);
  adminCentralesTab.classList.toggle("is-active", showAdminCentrales);
  adminOffrePrixTab?.classList.toggle("is-active", showAdminOffrePrix);
  adminOrderTab?.classList.toggle("is-active", showAdminOrder);
  tutorialView?.classList.toggle("is-hidden", !showTutorial);
  homeView.classList.toggle("is-hidden", !showHome);
  client360View.classList.toggle("is-hidden", !showClient360);
  statsView.classList.toggle("is-hidden", !showStats);
  antiErosionView?.classList.toggle("is-hidden", !showAntiErosion);
  orderView.classList.toggle("is-hidden", !showOrder);
  historyView?.classList.toggle("is-hidden", !showHistory);
  quoteView.classList.toggle("is-hidden", !showQuote);
  sampleView.classList.toggle("is-hidden", !showSample);
  expensesView.classList.toggle("is-hidden", !showExpenses);
  notesView.classList.toggle("is-hidden", !showNotes);
  tourView.classList.toggle("is-hidden", !showTour);
  relanceView?.classList.toggle("is-hidden", !showRelance);
  guideView?.classList.toggle("is-hidden", !showGuide);
  backlogView.classList.toggle("is-hidden", !showBacklog);
  prenetView.classList.toggle("is-hidden", !showPrenet);
  tarifView.classList.toggle("is-hidden", !showTarif);
  promotionView.classList.toggle("is-hidden", !showPromotion);
  prospectionView.classList.toggle("is-hidden", !showProspection);
  problemView?.classList.toggle("is-hidden", !showProblem);
  adminView.classList.toggle("is-hidden", !showAdmin);
  adminCheckingView.classList.toggle("is-hidden", !showAdminChecking);
  adminExecutiveExpensesView?.classList.toggle("is-hidden", !showAdminExecutiveExpenses);
  adminPrenetView.classList.toggle("is-hidden", !showAdminPrenet);
  adminPurchaseView.classList.toggle("is-hidden", !showAdminPurchase);
  adminDirectionView?.classList.toggle("is-hidden", !showAdminDirection);
  adminRuptureView?.classList.toggle("is-hidden", !showAdminRupture);
  adminStockView?.classList.toggle("is-hidden", !showAdminStock);
  adminCentralesView.classList.toggle("is-hidden", !showAdminCentrales);
  adminOffrePrixView?.classList.toggle("is-hidden", !showAdminOffrePrix);
  adminOrderView?.classList.toggle("is-hidden", !showAdminOrder);

  if (!showAdmin && currentUser?.role !== "admin") {
    const names = { tutorial: "Formation tablette", home: "Accueil", client360: "Fiche client", stats: "Statistiques", antiErosion: "Anti-érosion", order: "Saisie commande", history: "Historique commandes", quote: "Demande devis", sample: "Demande échantillon", expenses: "Frais", notes: "Prise de notes", prospection: "Prospection", relance: "Relances clients", tour: "Tournées", backlog: "Reliquats & litiges", prenet: "Prix nets", tarif: "Tarifs & Documents", promotion: "Promotions", problem: "Signaler un problème" };
    recordActivity("Onglet consulté", names[tabName] || tabName);
  }

  if (showTutorial) renderTutorial();
  if (showProspection) loadProspectionData();

  if (showStats) {
    loadClientArticleStatsFromDrive();
    renderCommercialStats();
    requestAnimationFrame(() => statsClientFilter?.focus());
  }

  if (showAdminDirection) {
    if (!clientArticleStats360?.available) {
      loadClientArticleStatsFromDrive().then(() => renderAdminDirection());
    }
    renderAdminDirection();
    renderDirectionAlerts();
  }

  if (showAntiErosion) loadAntiErosion();
  if (showRelance) openRelanceTab();
  if (showGuide && typeof window.renderProductGuide === "function") window.renderProductGuide();

  if (showClient360) {
    loadClientArticleStatsFromDrive();
    if (selectedClient360) selectClient360(selectedClient360);
    else renderClient360Empty();
    requestAnimationFrame(() => client360Search?.focus());
  }

  if (showOrder) {
    renderOrderHistory();
    loadOrdersFromServer().then(renderOrderHistory);
    requestAnimationFrame(() => clientSearch.focus());
  }

  if (showHistory) {
    loadDeliveryOrderHistory();
    requestAnimationFrame(() => historySearch?.focus());
  }

  if (showSample) {
    renderSampleLines();
    renderSampleHistory();
    // Sur tablette/telephone, ne pas ouvrir le clavier a l'arrivee sur l'onglet.
    if (!document.body.classList.contains("tablet-mode") && !window.matchMedia?.("(pointer: coarse)").matches) {
      requestAnimationFrame(() => sampleClientSearch?.focus());
    }
  }

  if (showExpenses) {
    renderExpenses();
    requestAnimationFrame(() => expensesPeriod?.focus());
  }

  if (showProblem) {
    requestAnimationFrame(() => problemTabSelect?.focus());
  }

  if (showAdminExecutiveExpenses) {
    renderExecutiveExpenses();
    loadExecutiveExpenseHistory();
    // Sur telephone, ne pas ouvrir le clavier des l'arrivee sur l'onglet.
    if (window.innerWidth > 760) requestAnimationFrame(() => executiveExpenseOwner?.focus());
  }

  if (showNotes) {
    if (selectedNotesClient) renderClientNotes();
    else renderNotesReminderInbox();
    requestAnimationFrame(() => notesClientSearch.focus());
  }

  if (showTour) {
    openTourPlanTab();
    requestAnimationFrame(() => tourPlan.map?.invalidateSize());
  }

  if (showBacklog) {
    loadBacklogItems();
    requestAnimationFrame(() => backlogSearch.focus());
  }

  if (showPrenet) {
    requestAnimationFrame(() => prenetClientSearch.focus());
  }

  if (showAdminPrenet) {
    renderAdminPrenets();
    requestAnimationFrame(() => adminPrenetSearch?.focus());
  }

  if (showAdminPurchase) {
    loadPurchaseComparatif();
    requestAnimationFrame(() => adminPurchaseSearch?.focus());
  }

  if (showAdminRupture) {
    loadRuptureComparatif();
    requestAnimationFrame(() => adminRuptureSearch?.focus());
  }

  if (showAdminStock) {
    loadStockComparatif();
    requestAnimationFrame(() => adminStockSearch?.focus());
  }

  if (showAdminCentrales) {
    loadCentralesData();
    requestAnimationFrame(() => centralesSearch?.focus());
  }

  if (showAdminOffrePrix) {
    renderOffrePrixLines();
    if (!adminPurchaseLoaded) loadPurchaseComparatif().then(() => renderOffrePrixLines());
    loadPriceOffers();
    requestAnimationFrame(() => offrePrixClientSearch?.focus());
  }

  if (showAdminOrder) {
    if (!adminOrderLineItems.length) addAdminOrderLine();
    renderAdminOrderLines();
    renderAdminOrderHistory();
    loadOrdersFromServer().then(renderAdminOrderHistory);
    if (!adminPurchaseLoaded) loadPurchaseComparatif().then(() => renderAdminOrderLines());
    requestAnimationFrame(() => adminOrderClientSearch?.focus());
  }

  if (showAdmin) loadAdminLogs();
  if (showAdminChecking) {
    renderAdminNotifications();
    if (!dashboardStatsOverride) restoreDashboardStatsCache();
    if (dashboardStatsOverride) renderAdminChecking();
    else if (dashboardStatsLoading && adminCheckingBody) {
      if (checkingStatus) checkingStatus.textContent = "Actualisation Drive…";
      adminCheckingBody.innerHTML = '<tr><td colspan="8" class="admin-empty">Chargement des statistiques Drive en cours…</td></tr>';
    }
    else loadDashboardStatsFromDrive();
  }

  if (showPromotion) {
    renderPromotions();
    refreshPromotionsFromDrive(true);
    startPromotionsAutoRefresh();
  } else {
    stopPromotionsAutoRefresh();
  }
}

function csvValue(value) {
  return `"${value.toString().replaceAll('"', '""')}"`;
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(csvValue).join(";")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  downloadBlob(filename, blob);
}

function buildErpCsvRows(validLines) {
  const rows = ["Référence (SKU)"];
  validLines.forEach((line) => {
    rows.push(line.product.ref);
  });
  return rows;
}

function downloadErpCsv(filename, rows) {
  const csv = rows.join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  downloadBlob(filename, blob);
}

function pdfText(value) {
  return value
    .toString()
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function toPdfHex(value) {
  const special = { "€": 128, "Œ": 140, "œ": 156, "Ÿ": 159, "–": 150, "—": 151, "…": 133 };
  return `<${Array.from(pdfText(value), (char) => {
    const code = special[char] ?? char.charCodeAt(0);
    return (code <= 255 ? code : 63).toString(16).padStart(2, "0");
  }).join("")}>`;
}

function pdfEscapeNumber(value) {
  return Number(value).toFixed(2).replace(/\.00$/, "");
}

function createPdfBlob({ orderNumber, orderDate, validLines, note, client }) {
  const pdfClient = client || selectedClient;
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 36;
  const pages = [];
  let commands = [];
  let y = pageHeight - margin;
  let pageNumber = 0;
  const pdfTotal = validLines.reduce((sum, line) => sum + line.lineTotal, 0);

  function addPage() {
    if (commands.length) {
      drawFooter();
      pages.push(commands.join("\n"));
    }
    commands = [];
    pageNumber += 1;
    y = pageHeight - margin;
    drawHeader();
  }

  function ensureSpace(height) {
    if (y - height < 100) {
      addPage();
    }
  }

  const measureContext = document.createElement("canvas").getContext("2d");
  function textWidth(value, size, bold = false) {
    measureContext.font = `${bold ? "bold " : ""}${size}px Arial`;
    return measureContext.measureText(pdfText(value)).width;
  }
  function wrapText(value, size, width, bold = false) {
    const lines = [];
    let current = "";
    for (const word of pdfText(value || "-").split(" ")) {
      if (current && textWidth(`${current} ${word}`, size, bold) > width - 3) {
        lines.push(current);
        current = "";
      }
      for (const char of (current ? " " : "") + word) {
        if (current && textWidth(current + char, size, bold) > width - 3) {
          lines.push(current);
          current = "";
        }
        current += char;
      }
    }
    if (current) lines.push(current);
    return lines;
  }
  function rightText(right, currentY, size, value, options = {}) {
    textAt(right - textWidth(value, size, options.bold), currentY, size, value, options);
  }

  function textAt(x, currentY, size, value, options = {}) {
    const font = options.bold ? "F2" : "F1";
    commands.push(`BT /${font} ${size} Tf ${pdfEscapeNumber(x)} ${pdfEscapeNumber(currentY)} Td ${toPdfHex(value)} Tj ET`);
  }

  function textLine(x, size, value, options = {}) {
    textAt(x, y, size, value, options);
    y -= options.lineHeight || 13;
  }

  function setColor(hex) {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    commands.push(`${pdfEscapeNumber(r)} ${pdfEscapeNumber(g)} ${pdfEscapeNumber(b)} rg`);
  }

  function setStroke(hex) {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    commands.push(`${pdfEscapeNumber(r)} ${pdfEscapeNumber(g)} ${pdfEscapeNumber(b)} RG`);
  }

  function fillRect(x, rectY, width, height, color) {
    setColor(color);
    commands.push(`${pdfEscapeNumber(x)} ${pdfEscapeNumber(rectY)} ${pdfEscapeNumber(width)} ${pdfEscapeNumber(height)} re f`);
    setColor("#1E1E22");
  }

  function strokeRect(x, rectY, width, height, color = "#DEDFE3") {
    setStroke(color);
    commands.push(`${pdfEscapeNumber(x)} ${pdfEscapeNumber(rectY)} ${pdfEscapeNumber(width)} ${pdfEscapeNumber(height)} re S`);
    setStroke("#1E1E22");
  }

  function hline(x1, x2, currentY, color = "#DEDFE3") {
    setStroke(color);
    commands.push(`${pdfEscapeNumber(x1)} ${pdfEscapeNumber(currentY)} m ${pdfEscapeNumber(x2)} ${pdfEscapeNumber(currentY)} l S`);
    setStroke("#1E1E22");
  }

  function drawHeader() {
    fillRect(margin, pageHeight - 50, 76, 4, "#E30613");
    textAt(margin, pageHeight - 30, 18, "Schuller Eh'klar", { bold: true });
    textAt(margin, pageHeight - 45, 7.5, "BROSSERIE ET OUTILLAGE POUR PEINTRES");
    textAt(margin, pageHeight - 58, 7.5, "4 rue Jean Marie Lehn - 67560 ROSHEIM - Tel. 03 88 04 68 04");
    textAt(margin, pageHeight - 70, 7.5, `www.schuller.eu - ${schullerOperationsEmail}`);

    textAt(pageWidth - 198, pageHeight - 30, 14, "BON DE COMMANDE", { bold: true });
    fillRect(pageWidth - 198, pageHeight - 54, 162, 22, "#F5F5F5");
    strokeRect(pageWidth - 198, pageHeight - 54, 162, 22);
    textAt(pageWidth - 190, pageHeight - 47, 8.5, `N° ${orderNumber}`, { bold: true });
    textAt(pageWidth - 190, pageHeight - 66, 8.5, `Date : ${orderDate}`);
    textAt(pageWidth - 190, pageHeight - 78, 7.5, `Dest. : ${schullerOperationsEmail}`);
    hline(margin, pageWidth - margin, pageHeight - 82, "#E30613");
    y = pageHeight - 104;
  }

  function drawFooter() {
    hline(margin, pageWidth - margin, 48, "#DEDFE3");
    textAt(margin, 34, 6.5, "SARL au capital de 24.000 Euros - RCS Saverne 2002 B 113 - SIRET 429542392 00031 - TVA FR36429542392");
    textAt(margin, 24, 6.5, "Banque CCM Strasbourg FR76 1027 8010 0400 0576 5794 597 - BIC CMCIFR2A");
    textAt(pageWidth - 58, 24, 7, `${pageNumber}`);
  }

  function drawInfoBoxes() {
    const boxW = (pageWidth - margin * 2 - 14) / 2;
    const fields = [
      [pdfClient.name, pdfClient.billingAddress || "-", `${pdfClient.billingZip} ${pdfClient.billingCity}`, `Code client : ${pdfClient.code}`, pdfClient.sector || ""],
      [pdfClient.name, pdfClient.deliveryAddress || "-", `${pdfClient.deliveryZip} ${pdfClient.deliveryCity}`, pdfClient.phone || "", pdfClient.email || ""]
    ].map((items) => items.flatMap((value, index) => wrapText(value, index === 0 ? 10 : 9, boxW - 20, index === 0).map((text) => ({ text, bold: index === 0 }))));
    const height = 38 + Math.max(...fields.map((rows) => rows.length)) * 13;
    fields.forEach((rows, index) => {
      const x = margin + index * (boxW + 14);
      strokeRect(x, y - height, boxW, height);
      fillRect(x, y - 24, boxW, 24, "#1E1E22");
      setColor("#FFFFFF");
      textAt(x + 10, y - 16, 9, index ? "Adresse de livraison" : "Adresse de facturation", { bold: true });
      setColor("#1E1E22");
      rows.forEach((row, n) => textAt(x + 10, y - 40 - n * 13, row.bold ? 10 : 9, row.text, { bold: row.bold }));
    });
    y -= height + 28;
  }

  function drawTableHeader() {
    fillRect(margin, y - 6, pageWidth - margin * 2, 23, "#E30613");
    setColor("#FFFFFF");
    textAt(42, y + 2, 8, "Réf.", { bold: true });
    textAt(87, y + 2, 8, "Gencod", { bold: true });
    textAt(171, y + 2, 8, "Désignation", { bold: true });
    rightText(422, y + 2, 8, "Qté", { bold: true });
    rightText(487, y + 2, 8, "Prix net HT", { bold: true });
    rightText(553, y + 2, 8, "Total HT", { bold: true });
    setColor("#1E1E22");
    y -= 23;
  }

  function drawProductRow(line, index) {
    const cells = [
      wrapText(line.product.ref, 8.5, 41),
      wrapText(line.product.gencod, 8, 80),
      wrapText(line.product.name, 9, 204, true),
      wrapText(line.qty, 9, 43),
      wrapText(formatter.format(line.unitPrice), 9, 61),
      wrapText(formatter.format(line.lineTotal), 9, 62)
    ];
    const rowHeight = Math.max(25, Math.max(...cells.map((cell) => cell.length)) * 12 + 10);
    // Keep ordinary rows together; split only a row taller than a full page.
    if (rowHeight < pageHeight - 250 && y - rowHeight < 100) { addPage(); drawTableHeader(); }
    let offset = 0;
    const count = Math.max(...cells.map((cell) => cell.length));
    while (offset < count) {
      if (y - 26 < 100) { addPage(); drawTableHeader(); }
      const take = Math.min(count - offset, Math.max(1, Math.floor((y - 110) / 12)));
      const height = Math.max(25, take * 12 + 10);
      if (index % 2 === 1) fillRect(margin, y - height + 12, pageWidth - margin * 2, height, "#F8F8F9");
      cells.forEach((rows, col) => rows.slice(offset, offset + take).forEach((value, n) => {
        const currentY = y - n * 12;
        if (col < 3) textAt([42, 87, 171][col], currentY, [8.5, 8, 9][col], value, { bold: col === 2 });
        else rightText([422, 487, 553][col - 3], currentY, 9, value);
      }));
      y -= height;
      hline(margin, pageWidth - margin, y + 12);
      offset += take;
    }
  }

  addPage();
  drawInfoBoxes();
  textLine(margin, 12, "Produits commandés", { bold: true, lineHeight: 25 });
  drawTableHeader();
  validLines.forEach((line, index) => drawProductRow(line, index));

  y -= 10;
  ensureSpace(92);
  const recapX = pageWidth - 210;
  fillRect(recapX, y - 38, 174, 46, "#F5F5F5");
  strokeRect(recapX, y - 38, 174, 46);
  fillRect(recapX, y - 38, 4, 46, "#E30613");
  textAt(recapX + 14, y - 6, 9, "Récapitulatif", { bold: true });
  textAt(recapX + 14, y - 25, 8, "Total HT");
  rightText(pageWidth - margin - 12, y - 25, 10, formatter.format(pdfTotal), { bold: true });
  y -= 56;

  if (note) {
    ensureSpace(48);
    textLine(margin, 10, "Note de commande", { bold: true, lineHeight: 18 });
    for (const paragraph of String(note).split(/\r?\n/)) {
      for (const row of wrapText(paragraph, 9, pageWidth - margin * 2)) {
        ensureSpace(15);
        textLine(margin, 9, row, { lineHeight: 14 });
      }
    }
  }

  textAt(margin, 74, 7, "Tous nos prix sont indiqués en Euros. Prix nets valables uniquement pour cette commande.");
  textAt(margin, 64, 7, "Document généré automatiquement par l'outil de saisie de commande Schuller Eh'klar France.");
  setColor("#1E1E22");

  addPage();

  const objects = [];
  const addObject = (content) => {
    objects.push(content);
    return objects.length;
  };

  const fontRegular = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBold = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageRefs = [];

  pages.forEach((pageCommands) => {
    const stream = pageCommands;
    const contentRef = addObject(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageRef = addObject(
      `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentRef} 0 R >>`
    );
    pageRefs.push(pageRef);
  });

  const pagesRef = addObject(`<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(" ")}] /Count ${pageRefs.length} >>`);
  pageRefs.forEach((pageRef) => {
    objects[pageRef - 1] = objects[pageRef - 1].replace("/Parent 0 0 R", `/Parent ${pagesRef} 0 R`);
  });
  const catalogRef = addObject(`<< /Type /Catalog /Pages ${pagesRef} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogRef} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function previewOrderFiles() {
  const validLines = getValidLines();
  if (!selectedClient) {
    alert("Selectionne d'abord un client.");
    clientSearch.focus();
    return;
  }
  if (!validLines.length) {
    alert("Ajoute au moins un produit valide.");
    return;
  }
  const orderDate = new Date().toLocaleDateString("fr-FR");
  const orderNumber = `APERCU-${Date.now().toString().slice(-6)}`;
  const note = orderNote.value.trim();
  const pdfBlob = createPdfBlob({ orderNumber, orderDate, validLines, note });
  previewPdfBlob(pdfBlob);
}

async function generateOrderFiles() {
  const validLines = getValidLines();
  const orderSendButton = document.querySelector("#generateOrderFiles");

  if (!selectedClient) {
    alert("Selectionne d'abord un client.");
    clientSearch.focus();
    return;
  }

  if (!validLines.length) {
    alert("Ajoute au moins un produit valide.");
    return;
  }

  const orderDate = new Date().toLocaleDateString("fr-FR");
  const orderNumber = `CMD-${Date.now().toString().slice(-6)}`;
  const note = orderNote.value.trim();
  const safeClientCode = selectedClient.code.replace(/[^a-z0-9_-]/gi, "_");
  const baseName = `${orderNumber}_${safeClientCode}`;
  const orderSnapshot = buildOrderSnapshot({ orderNumber, orderDate, note, validLines });
  const draftIdToClear = currentOrderDraftId;

  if (isTrainingAccount()) {
    storeOrder({
      ...orderSnapshot,
      orderNumber: `FORMATION-${Date.now().toString().slice(-4)}`,
    });
    if (draftIdToClear) deleteStoredOrder(draftIdToClear);
    currentOrderDraftId = null;
    markTutorialTabDone("order");
    alert("Mode formation : commande validée sans téléchargement réel.");
    resetOrder();
    renderOrderHistory();
    return;
  }

  const pdfBlob = createPdfBlob({ orderNumber, orderDate, validLines, note });
  const csvName = `${baseName}_ERP_REFERENCES.csv`;
  const pdfName = `${baseName}_COMMANDE_COMPLETE.pdf`;
  const csvText = `\uFEFF${buildErpCsvRows(validLines).join("\r\n")}`;

  storeOrder(orderSnapshot);
  if (draftIdToClear) deleteStoredOrder(draftIdToClear);
  currentOrderDraftId = null;
  if (orderSendButton) {
    orderSendButton.disabled = true;
    orderSendButton.textContent = "Envoi en cours…";
  }

  try {
    await postService({
      action: "sendOrderFiles",
      recipient: schullerOperationsEmail,
      destinationEmail: schullerOperationsEmail,
      order: JSON.stringify(orderSnapshot),
      csvName,
      csvContent: csvText,
      pdfName,
      pdfBase64: await blobToBase64(pdfBlob),
      timeoutMs: 60000,
    });
    recordActivity("Commande envoyée", `${orderNumber} - destinataire ${schullerOperationsEmail}`);
    alert(`Commande envoyée à ${schullerOperationsEmail}.`);
  } catch (error) {
    downloadErpCsv(csvName, buildErpCsvRows(validLines));
    downloadBlob(pdfName, pdfBlob);
    recordActivity("Commande prête à envoyer", `${orderNumber} - destinataire ${schullerOperationsEmail}`);
    alert(`Envoi automatique indisponible : les fichiers ont été téléchargés. Envoyez-les à ${schullerOperationsEmail}.`);
  } finally {
    if (orderSendButton) {
      orderSendButton.disabled = false;
      orderSendButton.textContent = "Envoyer la commande";
    }
  }
  localStorage.removeItem(`${orderDraftStorageKey}:${currentUser?.id || ""}`);
  setSyncStatus("ready", "Commande prête");
}

function resetOrder(clearDraft = true) {
  selectedClient = null;
  lines = [];
  clientSearch.value = "";
  orderNote.value = "";
  clientStatus.textContent = "Client non selectionne";
  clientStatus.classList.remove("is-ready");
  selectedClientBox.innerHTML = "<span>Aucun client choisi pour le moment.</span>";
  addLine();
  updateSummary();
  currentOrderDraftId = null;
  if (clearDraft) localStorage.removeItem(`${orderDraftStorageKey}:${currentUser?.id || ""}`);
}

function clearOrderClientForSearch(query) {
  selectedClient = null;
  lines = [];
  clientSearch.value = query;
  clientStatus.textContent = "Cliquez sur un client dans la liste";
  clientStatus.classList.remove("is-ready");
  selectedClientBox.innerHTML = "<span>Saisissez un nom, puis cliquez sur le client souhaité.</span>";
  addLine();
  updateSummary();
}

function handleOrderClientSearchInput(value) {
  if (selectedClient && normalize(value) !== normalize(selectedClient.name)) {
    clearOrderClientForSearch(value);
  }
  renderClientSuggestions(value);
}

function handleClient360SearchInput(value) {
  if (selectedClient360 && normalize(value) !== normalize(selectedClient360.name)) {
    renderClient360Empty("Saisissez un nom, puis cliquez sur le client souhaité.");
  }
  renderClient360Suggestions(value);
}

function handleQuoteClientSearchInput(value) {
  if (quoteCustomerMode !== "client") return;
  if (selectedQuoteClient && normalize(value) !== normalize(selectedQuoteClient.name)) {
    resetQuoteRequest();
  }
  renderQuoteClientSuggestions(value);
}

function handleNotesClientSearchInput(value) {
  if (selectedNotesClient && normalize(value) !== normalize(selectedNotesClient.name)) {
    renderNotesEmpty("Saisissez un nom, puis cliquez sur le client souhaité.");
  }
  renderNotesSuggestions(value);
}

function handlePrenetClientSearchInput(value) {
  if (selectedPrenetClient) {
    const fullLabel = `${selectedPrenetClient.name || ""}${selectedPrenetClient.code ? ` · ${selectedPrenetClient.code}` : ""}`;
    const typed = normalize(value);
    if (typed !== normalize(selectedPrenetClient.name || "") && typed !== normalize(fullLabel)) {
      selectedPrenetClient = null;
      prenetResult.innerHTML = `
        <div class="prenet-empty">
          <strong>Sélectionnez un client</strong>
          <span>Saisissez un nom, puis cliquez sur le client souhaité.</span>
        </div>`;
    }
  }
  renderPrenetSuggestions(value);
}

function refreshNotesHistoryFromCurrentMode() {
  if (notesHistoryMode === "all") {
    renderAllNotes();
  } else if (selectedNotesClient) {
    renderClientNotes();
  } else {
    renderNotesReminderInbox();
  }
}

function problemContextPayload(tab, message) {
  return {
    tab,
    message,
    user: currentUser ? JSON.stringify({
      id: currentUser.id || "",
      name: currentUser.name || "",
      sectors: currentUser.sectors || [],
      role: currentUser.role || "",
    }) : "",
    pageUrl: window.location.href,
    userAgent: navigator.userAgent,
    date: new Date().toISOString(),
  };
}

function openProblemMailFallback(tab, message) {
  const subject = `Probleme site Schuller - ${tab}`;
  const body = [
    `Onglet concerne : ${tab}`,
    "",
    message,
    "",
    currentUser ? `Compte : ${currentUser.name} (${(currentUser.sectors || []).join(" + ")})` : "",
    `Page : ${window.location.href}`,
  ].filter(Boolean).join("\n");
  window.location.href = `mailto:${schullerCommercialRequestEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

async function sendProblemReportDraft(event) {
  event.preventDefault();
  if (!problemTabSelect || !problemMessage || !problemStatus) return;
  const tab = problemTabSelect.value.trim();
  const message = problemMessage.value.trim();
  problemStatus.className = "tarif-send-status";
  if (!tab || !message) {
    problemStatus.textContent = "Choisissez l'onglet et décrivez le problème.";
    problemStatus.classList.add("is-error");
    return;
  }
  if (isTrainingAccount()) {
    showTrainingStatus(problemStatus, "Mode formation : problème noté, aucun e-mail réel envoyé.");
    problemForm?.reset();
    return;
  }
  if (sendProblemReport) {
    sendProblemReport.disabled = true;
    sendProblemReport.textContent = "Envoi en cours…";
  }
  try {
    await postService({
      action: "sendProblemReport",
      recipient: schullerCommercialRequestEmail,
      destinationEmail: schullerCommercialRequestEmail,
      ...problemContextPayload(tab, message),
    });
    problemStatus.textContent = `Problème envoyé à ${schullerCommercialRequestEmail}.`;
    problemStatus.classList.add("is-success");
    recordActivity("Problème signalé", `${tab} - ${message.slice(0, 120)}`);
    problemForm?.reset();
  } catch (error) {
    problemStatus.textContent = "Envoi automatique indisponible : ouverture d'un e-mail prérempli.";
    problemStatus.classList.add("is-warning");
    openProblemMailFallback(tab, message);
  } finally {
    if (sendProblemReport) {
      sendProblemReport.disabled = false;
      sendProblemReport.textContent = "Envoyer le problème";
    }
  }
}

function updateOfflineStatus() {
  if (!offlineStatus) return;
  const online = navigator.onLine !== false;
  offlineStatus.textContent = online ? "En ligne" : "Hors ligne";
  offlineStatus.classList.toggle("is-online", online);
  offlineStatus.classList.toggle("is-offline", !online);
}

clientSearch.addEventListener("input", (event) => handleOrderClientSearchInput(event.target.value));
orderNote.addEventListener("input", saveOrderDraft);
document.querySelector("#addLine").addEventListener("click", () => {
  addLine();
  saveOrderDraft();
});
document.querySelector("#generateOrderFiles").addEventListener("click", generateOrderFiles);
previewOrderFilesButton?.addEventListener("click", previewOrderFiles);
saveOrderDraftButton?.addEventListener("click", saveOrderAsDraft);
homeTab.addEventListener("click", () => setActiveTab("home"));
client360Tab.addEventListener("click", () => setActiveTab("client360"));
statsTab.addEventListener("click", () => setActiveTab("stats"));
antiErosionTab?.addEventListener("click", () => setActiveTab("antiErosion"));
document.querySelector("#erosionRefresh")?.addEventListener("click", () => loadAntiErosion(true));
["#erosionCommercialFilter", "#erosionSectorFilter", "#erosionFamilyFilter", "#erosionPercentFilter", "#erosionAmountFilter"].forEach((selector) => document.querySelector(selector)?.addEventListener("change", renderAntiErosionClients));
["#erosionClientFilter", "#erosionReferenceFilter"].forEach((selector) => document.querySelector(selector)?.addEventListener("input", renderAntiErosionClients));
document.querySelector("#erosionRequestForm")?.addEventListener("submit", submitAntiErosionRequest);
document.querySelector("#erosionRequestClose")?.addEventListener("click", () => document.querySelector("#erosionRequestDialog")?.close());
document.querySelector("#erosionRequestCancel")?.addEventListener("click", () => document.querySelector("#erosionRequestDialog")?.close());
orderTab.addEventListener("click", () => setActiveTab("order"));
historyTab?.addEventListener("click", () => setActiveTab("history"));
historyRefresh?.addEventListener("click", () => loadDeliveryOrderHistory(true));
historySearch?.addEventListener("input", renderDeliveryOrderHistory);
historyCommercialFilter?.addEventListener("change", renderDeliveryOrderHistory);
historySort?.addEventListener("change", renderDeliveryOrderHistory);
quoteTab.addEventListener("click", () => setActiveTab("quote"));
sampleTab.addEventListener("click", () => setActiveTab("sample"));
expensesTab.addEventListener("click", () => setActiveTab("expenses"));
notesTab.addEventListener("click", () => setActiveTab("notes"));
tourTab.addEventListener("click", () => setActiveTab("tour"));
relanceTab?.addEventListener("click", () => setActiveTab("relance"));
guideTab?.addEventListener("click", () => setActiveTab("guide"));
backlogTab.addEventListener("click", () => setActiveTab("backlog"));
prenetTab.addEventListener("click", () => setActiveTab("prenet"));
tarifTab.addEventListener("click", () => setActiveTab("tarif"));
promotionTab.addEventListener("click", () => setActiveTab("promotion"));
prospectionTab.addEventListener("click", () => setActiveTab("prospection"));
problemTab?.addEventListener("click", () => setActiveTab("problem"));
adminTab.addEventListener("click", () => setActiveTab("admin"));
adminCheckingTab.addEventListener("click", () => setActiveTab("adminChecking"));
adminExecutiveExpensesTab?.addEventListener("click", () => setActiveTab("adminExecutiveExpenses"));
adminPrenetTab.addEventListener("click", () => setActiveTab("adminPrenet"));
adminPurchaseTab.addEventListener("click", () => setActiveTab("adminPurchase"));
adminDirectionTab?.addEventListener("click", () => setActiveTab("adminDirection"));

directionAbcTable?.querySelectorAll("th[data-sort-key]").forEach((th) => {
  th.addEventListener("click", () => {
    const key = th.dataset.sortKey;
    if (directionAbcSort.key === key) {
      directionAbcSort.dir = directionAbcSort.dir === "desc" ? "asc" : "desc";
    } else {
      directionAbcSort = { key, dir: key === "client" ? "asc" : "desc" };
    }
    renderDirectionAbcTable(buildDirectionOverview());
  });
});

directionRefreshBtn?.addEventListener("click", async () => {
  if (directionRefreshBtn.disabled) return;
  const previousLabel = directionRefreshBtn.textContent;
  directionRefreshBtn.disabled = true;
  directionRefreshBtn.textContent = "Actualisation…";
  try {
    await Promise.all([
      loadClientArticleStatsFromDrive({ force: true }).catch(() => {}),
      loadPurchaseComparatif(),
      loadStockComparatif().catch(() => {}),
    ]);
  } finally {
    renderAdminDirection();
    renderDirectionAlerts();
    directionRefreshBtn.disabled = false;
    directionRefreshBtn.textContent = previousLabel;
  }
});
adminCentralesTab.addEventListener("click", () => setActiveTab("adminCentrales"));
adminOffrePrixTab?.addEventListener("click", () => setActiveTab("adminOffrePrix"));
adminOrderTab?.addEventListener("click", () => setActiveTab("adminOrder"));
adminOrderClientSearch?.addEventListener("input", (event) => handleAdminOrderClientSearchInput(event.target.value));
adminOrderAddLine?.addEventListener("click", addAdminOrderLine);
adminOrderSend?.addEventListener("click", generateAdminOrderFiles);
previewAdminOrderFilesButton?.addEventListener("click", previewAdminOrderFiles);
saveAdminOrderDraftButton?.addEventListener("click", saveAdminOrderAsDraft);
adminOrderClearHistory?.addEventListener("click", clearCurrentUserAdminOrders);
offrePrixClientSearch?.addEventListener("input", () => {
  const value = offrePrixClientSearch.value;
  if (selectedOffrePrixClient && value.trim() !== selectedOffrePrixClient.name) {
    selectedOffrePrixClient = null;
  }
  renderOffrePrixClientSuggestions(value);
});
document.querySelectorAll("[data-offre-prix-customer-mode]").forEach((button) => {
  button.addEventListener("click", () => setOffrePrixCustomerMode(button.dataset.offrePrixCustomerMode));
});
offrePrixProspectForm?.addEventListener("input", updateOffrePrixProspectClient);
offrePrixSelectedClient?.addEventListener("click", (event) => {
  if (event.target.closest("[data-role='offre-prix-clear-client']")) clearOffrePrixClient();
});
offrePrixAddLine?.addEventListener("click", addOffrePrixLine);
offrePrixClearLines?.addEventListener("click", clearOffrePrixLines);
offrePrixLines?.addEventListener("input", (event) => {
  const row = event.target.closest("[data-offre-line]");
  const field = event.target.dataset.offreField;
  if (!row || !field) return;
  const lineId = row.dataset.offreLine;
  updateOffrePrixLine(lineId, field, event.target.value);
  // Des qu'une reference tapee ou choisie dans la liste correspond exactement
  // a un article, on applique la reference et on avance directement le focus
  // sur la quantite : plus besoin d'appuyer sur Tab pour passer a la case suivante.
  if (field === "ref" && findProduct(event.target.value)) {
    applyOffrePrixReference(lineId, event.target.value);
    const updatedRow = offrePrixLines.querySelector(`[data-offre-line="${CSS.escape(lineId)}"]`);
    const qtyInput = updatedRow?.querySelector('[data-offre-field="qty"]');
    if (qtyInput) {
      qtyInput.focus();
      qtyInput.select();
    }
  }
});
offrePrixLines?.addEventListener("change", (event) => {
  const row = event.target.closest("[data-offre-line]");
  if (!row || event.target.dataset.offreField !== "ref") return;
  applyOffrePrixReference(row.dataset.offreLine, event.target.value);
});
offrePrixLines?.addEventListener("click", (event) => {
  const removeId = event.target.closest("[data-remove-offre-line]")?.dataset.removeOffreLine;
  if (removeId) { removeOffrePrixLine(removeId); return; }
  const menuButton = event.target.closest("[data-offre-menu]");
  if (menuButton) { event.stopPropagation(); openOffrePrixLineMenu(menuButton); }
});
document.addEventListener("click", (event) => {
  if (offrePrixLineMenu && !event.target.closest(".offre-line-menu") && !event.target.closest("[data-offre-menu]")) closeOffrePrixLineMenu();
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeOffrePrixLineMenu(); });
window.addEventListener("resize", closeOffrePrixLineMenu);
document.addEventListener("scroll", closeOffrePrixLineMenu, true);
let offrePrixDragId = null;
offrePrixLines?.addEventListener("dragstart", (event) => {
  const handle = event.target.closest?.("[data-offre-drag]");
  if (!handle) { event.preventDefault(); return; }
  offrePrixDragId = handle.dataset.offreDrag;
  const row = handle.closest("[data-offre-line]");
  row?.classList.add("is-dragging");
  try {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", offrePrixDragId);
    if (row) event.dataTransfer.setDragImage(row, 20, 20);
  } catch (error) {}
});
offrePrixLines?.addEventListener("dragover", (event) => {
  if (!offrePrixDragId) return;
  const row = event.target.closest("[data-offre-line]");
  if (!row) return;
  event.preventDefault();
  const rect = row.getBoundingClientRect();
  const after = event.clientY > rect.top + rect.height / 2;
  offrePrixLines.querySelectorAll(".drop-before, .drop-after").forEach((item) => item.classList.remove("drop-before", "drop-after"));
  row.classList.add(after ? "drop-after" : "drop-before");
});
offrePrixLines?.addEventListener("drop", (event) => {
  if (!offrePrixDragId) return;
  event.preventDefault();
  const row = event.target.closest("[data-offre-line]");
  const after = row?.classList.contains("drop-after");
  const dragId = offrePrixDragId;
  offrePrixDragId = null;
  if (row) dropOffrePrixLine(dragId, row.dataset.offreLine, after);
});
offrePrixLines?.addEventListener("dragend", () => {
  offrePrixDragId = null;
  offrePrixLines.querySelectorAll(".is-dragging, .drop-before, .drop-after").forEach((item) => item.classList.remove("is-dragging", "drop-before", "drop-after"));
});
// Couleur du message d'envoi (vert = fait, rouge = probleme).
if (offrePrixStatus) {
  new MutationObserver(() => {
    const text = offrePrixStatus.textContent || "";
    offrePrixStatus.classList.toggle("is-error", /impossible|invalide|erreur|échou|indisponible|refus|bloqué|trop de temps|inattendue/i.test(text));
    offrePrixStatus.classList.toggle("is-success", !offrePrixStatus.classList.contains("is-error") && /envoyée|enregistrée|téléchargé|ouvert|exporté|mis à jour/i.test(text));
  }).observe(offrePrixStatus, { childList: true, characterData: true, subtree: true });
}
offrePrixPreview?.addEventListener("click", previewOffrePrix);
offrePrixSaveDraft?.addEventListener("click", saveOffrePrixDraft);
offrePrixSend?.addEventListener("click", sendOffrePrixEmail);
offrePrixHistorySearch?.addEventListener("input", renderPriceOffersHistory);
offrePrixHistorySectorFilter?.addEventListener("change", renderPriceOffersHistory);
offrePrixHistoryExport?.addEventListener("click", exportPriceOffersToExcel);
offrePrixHistoryList?.addEventListener("click", (event) => {
  const deleteId = event.target.closest("[data-delete-price-offer]")?.dataset.deletePriceOffer;
  if (deleteId) { deletePriceOfferRecord(deleteId); return; }
  const loadId = event.target.closest("[data-load-price-offer]")?.dataset.loadPriceOffer;
  if (loadId) loadPriceOfferIntoForm(loadId);
});
offrePrixCancelEdit?.addEventListener("click", () => {
  cancelOffrePrixEdit();
  offrePrixLineItems = [];
  renderOffrePrixLines();
  clearOffrePrixClient();
  if (offrePrixEmail) offrePrixEmail.value = "";
  if (offrePrixMessage) offrePrixMessage.value = "";
  resetOffrePrixValidityDate();
});

resetOffrePrixValidityDate();

offrePrixExportCsv?.addEventListener("click", exportOffrePrixExcel);

offrePrixImportInput?.addEventListener("change", () => {
  const file = offrePrixImportInput.files?.[0];
  if (file) handleOffrePrixImportFile(file);
  offrePrixImportInput.value = "";
});

if (offrePrixDropzone) {
  ["dragenter", "dragover"].forEach((eventName) => {
    offrePrixDropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      offrePrixDropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "dragend"].forEach((eventName) => {
    offrePrixDropzone.addEventListener(eventName, () => offrePrixDropzone.classList.remove("is-dragover"));
  });
  offrePrixDropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    offrePrixDropzone.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) handleOffrePrixImportFile(file);
  });
}

adminPurchaseFileInput?.addEventListener("change", () => {
  const file = adminPurchaseFileInput.files?.[0];
  if (file) handleAdminPurchaseFile(file);
  adminPurchaseFileInput.value = "";
});

if (adminPurchaseDropzone) {
  ["dragenter", "dragover"].forEach((eventName) => {
    adminPurchaseDropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      adminPurchaseDropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "dragend"].forEach((eventName) => {
    adminPurchaseDropzone.addEventListener(eventName, () => adminPurchaseDropzone.classList.remove("is-dragover"));
  });
  adminPurchaseDropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    adminPurchaseDropzone.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) handleAdminPurchaseFile(file);
  });
}

adminPurchaseSearch?.addEventListener("input", () => renderAdminPurchase());
adminPurchaseExport?.addEventListener("click", exportAdminPurchaseComparatif);
adminPurchaseStatusSelect?.addEventListener("change", () => setAdminPurchaseStatusFilter(adminPurchaseStatusSelect.value));
adminPurchaseSummary?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-purchase-filter]");
  if (!button) return;
  setAdminPurchaseStatusFilter(button.dataset.adminPurchaseFilter);
});

document.querySelectorAll("[data-admin-purchase-sort-btn]").forEach((button) => {
  button.addEventListener("click", () => setAdminPurchaseSort(button.dataset.adminPurchaseSortBtn));
});

adminPurchaseBody?.addEventListener("change", (event) => {
  const input = event.target.closest("[data-admin-purchase-price-input]");
  if (!input) return;
  saveAdminPurchasePrice(input.dataset.adminPurchasePriceInput, input.value);
});
adminRuptureFileInput?.addEventListener("change", () => {
  const file = adminRuptureFileInput.files?.[0];
  if (file) handleAdminRuptureFile(file);
  adminRuptureFileInput.value = "";
});
if (adminRuptureDropzone) {
  ["dragenter", "dragover"].forEach((eventName) => {
    adminRuptureDropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      adminRuptureDropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "dragend"].forEach((eventName) => {
    adminRuptureDropzone.addEventListener(eventName, () => adminRuptureDropzone.classList.remove("is-dragover"));
  });
  adminRuptureDropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    adminRuptureDropzone.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) handleAdminRuptureFile(file);
  });
}
adminRuptureSearch?.addEventListener("input", () => renderAdminRupture());
adminRuptureStatusSelect?.addEventListener("change", () => setAdminRuptureStatusFilter(adminRuptureStatusSelect.value));
adminRuptureSummary?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-rupture-filter]");
  if (!button) return;
  const status = button.dataset.adminRuptureFilter;
  if (status === "retour") {
    adminRuptureRetourBox?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  setAdminRuptureStatusFilter(status);
});
document.querySelectorAll("[data-admin-rupture-sort-btn]").forEach((button) => {
  button.addEventListener("click", () => setAdminRuptureSort(button.dataset.adminRuptureSortBtn));
});
adminRuptureBody?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-admin-rupture-history-btn]");
  if (!btn) return;
  toggleAdminRuptureHistory(btn.dataset.adminRuptureHistoryBtn);
});
adminRuptureRetourBox?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-admin-rupture-retour-ref]");
  if (!btn) return;
  toggleAdminRuptureRetourHistory(btn.dataset.adminRuptureRetourRef);
});
adminRuptureTab?.addEventListener("click", () => setActiveTab("adminRupture"));
adminStockFileInput?.addEventListener("change", () => {
  const file = adminStockFileInput.files?.[0];
  if (file) handleAdminStockFile(file);
  adminStockFileInput.value = "";
});
if (adminStockDropzone) {
  ["dragenter", "dragover"].forEach((eventName) => {
    adminStockDropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      adminStockDropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "dragend"].forEach((eventName) => {
    adminStockDropzone.addEventListener(eventName, () => adminStockDropzone.classList.remove("is-dragover"));
  });
  adminStockDropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    adminStockDropzone.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) handleAdminStockFile(file);
  });
}
adminStockSearch?.addEventListener("input", () => renderAdminStock());
adminStockStatusSelect?.addEventListener("change", () => setAdminStockStatusFilter(adminStockStatusSelect.value));
adminStockQtyMin?.addEventListener("input", () => renderAdminStock());
adminStockQtyMax?.addEventListener("input", () => renderAdminStock());
adminStockSummary?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-stock-filter]");
  if (!button) return;
  const status = button.dataset.adminStockFilter;
  setAdminStockStatusFilter(status);
  if (status && adminStockStatusFilter === status) {
    // Affiche le tableau filtre juste sous les compteurs.
    adminStockBody?.closest(".admin-log-wrap")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
document.querySelectorAll("[data-admin-stock-sort-btn]").forEach((button) => {
  button.addEventListener("click", () => setAdminStockSort(button.dataset.adminStockSortBtn));
});
adminStockDisparusBox?.addEventListener("click", (event) => {
  if (!event.target.closest("[data-admin-stock-show-disparus]")) return;
  setAdminStockStatusFilter("disparu");
  adminStockBody?.closest(".admin-log-wrap")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
adminStockBody?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-admin-stock-history-btn]");
  if (!btn) return;
  toggleAdminStockHistory(btn.dataset.adminStockHistoryBtn);
});
adminStockTab?.addEventListener("click", () => setActiveTab("adminStock"));
adminDirectionView?.addEventListener("click", (event) => {
  const key = event.target.closest("[data-direction-client]")?.dataset.directionClient;
  if (key) openDirectionClient(key);
});
document.querySelector("#client360Deliveries")?.addEventListener("click", (event) => {
  if (!event.target.closest("[data-client360-open-history]") || !selectedClient360) return;
  const client = selectedClient360;
  setActiveTab("history");
  if (historySearch) historySearch.value = client.name || client.code || "";
  renderDeliveryOrderHistory();
});
adminNotificationsList?.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-admin-notification-tab]")?.dataset.adminNotificationTab;
  if (tab) setActiveTab(tab);
});
stockAlertSearch?.addEventListener("input", () => {
  stockAlertSelectedProduct = null;
  renderStockAlertSuggestions(stockAlertSearch.value);
});
stockAlertAdd?.addEventListener("click", addStockAlertThreshold);
stockAlertsList?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-remove-stock-alert]");
  if (!btn) return;
  removeStockAlertThreshold(btn.dataset.removeStockAlert);
});
prospectionReminderOk?.addEventListener("click", dismissProspectionReminder);
refreshAdminLogs.addEventListener("click", loadAdminLogs);
adminScopeFilter.addEventListener("change", renderAdminDashboard);
resetAdminDashboard.addEventListener("click", resetAdminLogDisplay);
adminSendHistoryFilters?.addEventListener("click", (event) => {
  const button = event.target.closest(".send-history-tag");
  if (!button) return;
  adminSendHistoryCategoryFilter = button.dataset.category || "all";
  renderAdminSendHistory();
});
adminSampleAnalyze?.addEventListener("click", renderAdminSampleAnalysis);
adminSampleExport?.addEventListener("click", exportAdminSampleRows);
refreshAdminChecking.addEventListener("click", () => loadDashboardStatsFromDrive({ force: true }));
refreshDashboardData?.addEventListener("click", refreshDashboardDataFromDrive);
statsResetFilters?.addEventListener("click", resetCommercialStatsFilters);
sendStatsReport?.addEventListener("click", sendClientStatsReport);
exportStatsCsv?.addEventListener("click", exportCommercialStatsToCsv);
previewStatsReport?.addEventListener("click", previewClientStatsReport);
toggleStatsSendPanel?.addEventListener("click", () => {
  statsSendPanel?.classList.toggle("is-hidden");
  if (statsSendPanel && !statsSendPanel.classList.contains("is-hidden")) statsReportRecipient?.focus();
});
statsClientFilter?.addEventListener("input", renderCommercialStatsClientSuggestions);
statsClientFilter?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const firstSuggestion = statsClientSuggestions?.querySelector(".suggestion");
  if (firstSuggestion) {
    event.preventDefault();
    firstSuggestion.click();
  }
});
statsClientChips?.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-stats-client]");
  if (!removeButton) return;
  removeStatsSelectedClient(removeButton.getAttribute("data-remove-stats-client"));
});
[statsReferenceFilter, statsArticleFilter, statsSortSelect].forEach((control) => {
  control?.addEventListener("input", renderCommercialStats);
  control?.addEventListener("change", renderCommercialStats);
});
adminPrenetCommercialFilter?.addEventListener("change", () => {
  selectedAdminPrenetClient = null;
  selectedAdminPrenetRefs = [];
  if (adminPrenetReferenceInput) adminPrenetReferenceInput.value = "";
  renderAdminPrenetSuggestions();
  renderAdminPrenets();
});
adminPrenetSearch?.addEventListener("input", () => {
  selectedAdminPrenetClient = null;
  selectedAdminPrenetRefs = [];
  if (adminPrenetReferenceInput) adminPrenetReferenceInput.value = "";
  renderAdminPrenetSuggestions();
  renderAdminPrenets();
});
adminPrenetSuggestions?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-prenet-index]");
  if (!button) return;
  const clients = getAdminPrenetSelectableClients();
  const client = clients[Number(button.dataset.adminPrenetIndex)];
  if (client) selectAdminPrenetClient(client);
});
adminPrenetClearClient?.addEventListener("click", () => {
  selectedAdminPrenetClient = null;
  selectedAdminPrenetRefs = [];
  if (adminPrenetSearch) adminPrenetSearch.value = "";
  if (adminPrenetReferenceInput) adminPrenetReferenceInput.value = "";
  adminPrenetSuggestions?.classList.remove("is-open");
  adminPrenetReferenceSuggestions?.classList.remove("is-open");
  renderAdminPrenets();
  adminPrenetSearch?.focus();
});
adminPrenetReferenceInput?.addEventListener("input", renderAdminPrenetReferenceSuggestions);
adminPrenetReferenceInput?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  addAdminPrenetReferencesFromInput();
});
adminPrenetReferenceSuggestions?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-prenet-ref-index]");
  if (!button) return;
  const matches = getAdminPrenetReferenceMatches(adminPrenetReferenceInput?.value || "");
  const entry = matches[Number(button.dataset.adminPrenetRefIndex)];
  if (entry?.ref) addAdminPrenetReference(entry.ref);
});
adminPrenetReferenceChips?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-prenet-remove-ref]");
  if (!button) return;
  removeAdminPrenetReference(button.dataset.adminPrenetRemoveRef);
});
adminPrenetDownload?.addEventListener("click", downloadAdminPrenetPdf);
adminPrenetSend?.addEventListener("click", sendAdminPrenetPrices);
adminPrenetRefresh?.addEventListener("click", refreshPrenetDataFromDrive);
document.querySelectorAll("[data-admin-prenet-sort-btn]").forEach((button) => {
  button.addEventListener("click", () => setAdminPrenetSort(button.dataset.adminPrenetSortBtn));
});
tutorialTab?.addEventListener("click", () => setActiveTab("tutorial"));
tutorialSteps?.addEventListener("click", (event) => {
  const openButton = event.target.closest("[data-tutorial-open]");
  if (openButton) {
    openTutorialStep(openButton.dataset.tutorialOpen);
    return;
  }
  const completeButton = event.target.closest("[data-tutorial-complete]");
  if (completeButton) setTutorialStepDone(completeButton.dataset.tutorialComplete, true);
});
resetTutorialProgress?.addEventListener("click", () => {
  saveTutorialProgress(new Set());
  renderTutorial();
});
document.querySelectorAll("[data-tablet-tab]").forEach((button) => {
  button.addEventListener("click", () => setActiveTab(button.dataset.tabletTab));
});
refreshBacklog.addEventListener("click", () => loadBacklogItems(false));
backlogSearch.addEventListener("input", renderBacklog);
backlogTypeFilter.addEventListener("change", renderBacklog);
backlogSectorFilter?.addEventListener("change", renderBacklog);
backlogHideResolved?.addEventListener("click", () => {
  try {
    localStorage.setItem(backlogHideResolvedKey, isBacklogHidingResolved() ? "0" : "1");
  } catch (error) {
    // navigation privee : le choix ne sera pas memorise
  }
  renderBacklog();
});
backlogTypeSelect?.addEventListener("change", () => {
  if (backlogTypeFilter) backlogTypeFilter.value = backlogTypeSelect.value;
  renderBacklog();
});
backlogBody.addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-backlog-done]");
  if (!checkbox) return;
  setBacklogDone(checkbox.dataset.backlogDone, checkbox.checked);
  renderBacklog();
});
backlogBody.addEventListener("click", (event) => {
  const button = event.target.closest("[data-backlog-hide]");
  if (!button) return;
  hideBacklogItem(button.dataset.backlogHide);
  renderBacklog();
});
clearHistoryOrders.addEventListener("click", clearCurrentUserOrders);
client360Search?.addEventListener("input", (event) => handleClient360SearchInput(event.target.value));
document.querySelector("#client360Grid")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-client360-open]");
  if (!button) return;
  openClient360LinkedTab(button.dataset.client360Open, button.dataset.orderId || "");
});
client360Summary?.addEventListener("click", (event) => {
  const wazeButton = event.target.closest("[data-client360-waze]");
  if (!wazeButton) return;
  openClientWazeByCode(wazeButton.dataset.client360Waze);
});
quoteClientSearch.addEventListener("input", (event) => handleQuoteClientSearchInput(event.target.value));
document.querySelectorAll("[data-quote-customer-mode]").forEach((button) => {
  button.addEventListener("click", () => setQuoteCustomerMode(button.dataset.quoteCustomerMode));
});
quoteProspectForm?.addEventListener("input", updateQuoteProspectClient);
addQuoteLine.addEventListener("click", addQuoteLineItem);
sendQuoteRequest.addEventListener("click", sendQuoteRequestDraft);
quoteHistorySearch?.addEventListener("input", renderQuoteHistory);
quoteHistoryList?.addEventListener("click", (event) => {
  const statusButton = event.target.closest("[data-quote-status]");
  if (statusButton) {
    updateQuoteHistoryStatus(statusButton.dataset.quoteStatus, statusButton.dataset.status);
    return;
  }
  const deleteButton = event.target.closest("[data-quote-delete]");
  if (deleteButton) deleteQuoteHistoryItem(deleteButton.dataset.quoteDelete);
});
quoteLines.addEventListener("input", (event) => {
  const row = event.target.closest("[data-quote-line]");
  const field = event.target.dataset.quoteField;
  if (!row || !field) return;
  updateQuoteLine(row.dataset.quoteLine, field, event.target.value);
});
quoteLines.addEventListener("change", (event) => {
  const row = event.target.closest("[data-quote-line]");
  if (!row || event.target.dataset.quoteField !== "ref") return;
  applyQuoteReference(row.dataset.quoteLine, event.target.value);
});
quoteLines.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-quote-line]");
  if (!button) return;
  removeQuoteLineItem(button.dataset.removeQuoteLine);
});
sampleClientSearch.addEventListener("input", (event) => handleSampleClientSearchInput(event.target.value));
document.querySelector("#samplePersonalToggle")?.addEventListener("click", () => setSamplePersonalMode(!samplePersonalMode));
document.querySelector("#samplePersonalForm")?.addEventListener("input", refreshSamplePersonalClient);
addSampleLine.addEventListener("click", addSampleLineItem);
sendSampleRequest.addEventListener("click", sendSampleRequestDraft);
sampleHistorySearch?.addEventListener("input", renderSampleHistory);
sampleLines.addEventListener("input", (event) => {
  const row = event.target.closest("[data-sample-line]");
  const field = event.target.dataset.sampleField;
  if (!row || !field) return;
  updateSampleLine(row.dataset.sampleLine, field, event.target.value);
});
sampleLines.addEventListener("change", (event) => {
  const row = event.target.closest("[data-sample-line]");
  if (!row || event.target.dataset.sampleField !== "ref") return;
  applySampleReference(row.dataset.sampleLine, event.target.value);
});
sampleLines.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-sample-line]");
  if (!button) return;
  removeSampleLineItem(button.dataset.removeSampleLine);
});
addExpenseLine.addEventListener("click", addExpenseLineItem);
newExpenseDraft.addEventListener("click", resetExpenses);
saveExpenseDraft.addEventListener("click", saveCurrentExpenseDraft);
sendExpenseReport.addEventListener("click", sendExpenseReportDraft);
expenseHistorySearch.addEventListener("input", renderExpenseHistory);
expensesLines.addEventListener("input", (event) => {
  const row = event.target.closest("[data-expense-line]");
  const field = event.target.dataset.expenseField;
  if (!row || !field || field === "receipt") return;
  setExpenseLineField(row.dataset.expenseLine, field, event.target.value);
});
expensesLines.addEventListener("change", (event) => {
  const row = event.target.closest("[data-expense-line]");
  const field = event.target.dataset.expenseField;
  if (!row || !field) return;
  const line = expenseLineItems.find((item) => item.id === row.dataset.expenseLine);
  if (!line) return;
  if (field === "receipt") {
    const file = event.target.files?.[0] || null;
    line.receiptFile = file;
    line.receiptName = file ? file.name : "";
    line.receiptDataUrl = "";
    line.receiptMimeType = "";
    renderExpenses();
    return;
  }
  updateExpenseLine(line.id, field, event.target.value);
});
expensesLines.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-expense-line]");
  if (!button) return;
  removeExpenseLine(button.dataset.removeExpenseLine);
});
addExecutiveExpenseLine?.addEventListener("click", addExecutiveExpenseLineItem);
resetExecutiveExpenses?.addEventListener("click", resetExecutiveExpensesForm);
saveExecutiveExpenseDraft?.addEventListener("click", saveCurrentExecutiveExpenseDraft);
sendExecutiveExpenseReport?.addEventListener("click", sendExecutiveExpenseReportDraft);
executiveExpensesLines?.addEventListener("input", (event) => {
  const row = event.target.closest("[data-executive-expense-line]");
  const field = event.target.dataset.executiveExpenseField;
  if (!row || !field || field === "receipt") return;
  setExecutiveExpenseLineField(row.dataset.executiveExpenseLine, field, event.target.value);
});
executiveExpensesLines?.addEventListener("change", (event) => {
  const row = event.target.closest("[data-executive-expense-line]");
  const field = event.target.dataset.executiveExpenseField;
  if (!row || !field) return;
  const line = executiveExpenseLineItems.find((item) => item.id === row.dataset.executiveExpenseLine);
  if (!line) return;
  if (field === "receipt") {
    const file = event.target.files?.[0] || null;
    line.receiptFile = file;
    line.receiptName = file ? file.name : "";
    line.receiptDataUrl = "";
    line.receiptMimeType = "";
    renderExecutiveExpenses();
    return;
  }
  updateExecutiveExpenseLine(line.id, field, event.target.value);
});
executiveExpensesLines?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-executive-expense-line]");
  if (!button) return;
  removeExecutiveExpenseLine(button.dataset.removeExecutiveExpenseLine);
});
executiveExpenseHistorySearch?.addEventListener("input", renderExecutiveExpenseHistory);
executiveExpenseHistoryList?.addEventListener("click", (event) => {
  const openButton = event.target.closest("[data-open-executive-expense-draft]");
  if (openButton) {
    openExecutiveExpenseDraft(openButton.dataset.openExecutiveExpenseDraft);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-executive-expense-draft]");
  if (deleteButton) deleteExecutiveExpenseDraft(deleteButton.dataset.deleteExecutiveExpenseDraft);
});
expenseHistoryList.addEventListener("click", (event) => {
  const openButton = event.target.closest("[data-open-expense-draft]");
  if (openButton) {
    openExpenseDraft(openButton.dataset.openExpenseDraft);
    return;
  }
  const renameButton = event.target.closest("[data-rename-expense-draft]");
  if (renameButton) {
    renameExpenseDraft(renameButton.dataset.renameExpenseDraft);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-expense-draft]");
  if (deleteButton) deleteExpenseDraft(deleteButton.dataset.deleteExpenseDraft);
});
adminExpenseBody?.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-admin-expense]");
  if (!deleteButton) return;
  deleteAdminExpenseReport(deleteButton.dataset.deleteAdminExpense);
});
notesClientSearch.addEventListener("input", (event) => handleNotesClientSearchInput(event.target.value));
showAllNotesButton.addEventListener("click", renderAllNotes);
notesForm.addEventListener("submit", saveClientNote);
cancelEditNote.addEventListener("click", cancelNoteEdit);
startVoiceNote.addEventListener("click", toggleVoiceNote);
finishVisitButton.addEventListener("click", finishVisit);
exportVisitReportButton.addEventListener("click", () => exportVisitReport(false));
reportStartDate.addEventListener("change", refreshNotesHistoryFromCurrentMode);
reportEndDate.addEventListener("change", refreshNotesHistoryFromCurrentMode);
exportPeriodReportButton.addEventListener("click", () => exportVisitReport(notesHistoryMode === "client" && Boolean(selectedNotesClient)));
sendVisitReportButton.addEventListener("click", () => sendVisitReport(notesHistoryMode === "client" && Boolean(selectedNotesClient)));
noteReminderEnabled.addEventListener("change", () => setReminderFieldsEnabled(noteReminderEnabled.checked));
notesForm.addEventListener("click", (event) => {
  const templateButton = event.target.closest("[data-note-template]");
  if (!templateButton) return;
  const text = templateButton.dataset.noteTemplate;
  const separator = notesText.value.trim() ? "\n" : "";
  notesText.value = `${notesText.value.trimEnd()}${separator}${text}`;
  if (templateButton.dataset.templateReminder === "1") {
    setReminderFieldsEnabled(true);
    if (!noteReminderDate.value) {
      const date = new Date();
      date.setDate(date.getDate() + 7);
      noteReminderDate.value = date.toISOString().slice(0, 10);
    }
    if (!noteReminderText.value.trim()) noteReminderText.value = "Relancer le client";
  }
  notesText.focus();
});
notesList.addEventListener("click", (event) => {
  const editId = event.target.closest("[data-edit-note]")?.dataset.editNote;
  const deleteId = event.target.closest("[data-delete-note]")?.dataset.deleteNote;
  const doneId = event.target.closest("[data-done-reminder]")?.dataset.doneReminder;
  if (editId) editClientNote(editId);
  if (deleteId) deleteClientNote(deleteId);
  if (doneId) markReminderDone(doneId);
});
notesReminderFocus.addEventListener("click", (event) => {
  const openId = event.target.closest("[data-open-reminder]")?.dataset.openReminder;
  const doneId = event.target.closest("[data-done-reminder]")?.dataset.doneReminder;
  if (openId) openReminderNote(openId);
  if (doneId) markReminderDone(doneId);
});
tourSearch.addEventListener("input", renderTourPlanner);
tourClientList.addEventListener("click", (event) => {
  const code = event.target.closest("[data-tour-toggle]")?.dataset.tourToggle;
  if (code) toggleTourClient(code);
});
tourMap.addEventListener("click", (event) => {
  const code = event.target.closest("[data-tour-toggle]")?.dataset.tourToggle;
  if (code) toggleTourClient(code);
});
tourSelectedList.addEventListener("click", (event) => {
  const code = event.target.closest("[data-tour-toggle]")?.dataset.tourToggle;
  if (code) toggleTourClient(code);
});
clearTourSelection.addEventListener("click", clearTour);
locateTourUser?.addEventListener("click", startTourLocationTracking);
openGoogleMapsRoute.addEventListener("click", openGoogleRoute);
openWazeRoute.addEventListener("click", openWazeNextClient);
saveTourButton.addEventListener("click", saveCurrentTour);
loadTourButton.addEventListener("click", loadSavedTour);
deleteTourButton.addEventListener("click", deleteSavedTour);
savedTourSelect.addEventListener("change", () => {
  const tour = getCurrentUserSavedTours().find((item) => item.id === savedTourSelect.value);
  if (tour) tourName.value = tour.name;
});
homeRemindersList.addEventListener("click", (event) => {
  const openId = event.target.closest("[data-open-reminder]")?.dataset.openReminder;
  const doneId = event.target.closest("[data-done-reminder]")?.dataset.doneReminder;
  if (openId) openReminderNote(openId);
  if (doneId) markReminderDone(doneId);
});
prenetClientSearch.addEventListener("input", (event) => handlePrenetClientSearchInput(event.target.value));
prenetSendForm?.addEventListener("submit", sendCommercialPrenetPrices);
previewPrenetPrices?.addEventListener("click", previewCommercialPrenetPrices);
prenetResult.addEventListener("input", (event) => {
  if (event.target?.id !== "prenetReferenceSearch" || !selectedPrenetClient) return;
  const results = document.querySelector("#prenetReferenceResults");
  if (results) results.innerHTML = renderPrenetReferenceResults(selectedPrenetClient, event.target.value);
});
selectTarif5010.addEventListener("click", () => openTarifForm("tarif-50-plus-10"));
selectTarifBase.addEventListener("click", () => openTarifForm("tarif-de-base"));
selectCatalogue2026.addEventListener("click", () => openTarifForm("catalogue-2026"));
selectAccountOpening.addEventListener("click", () => openTarifForm("ouverture-de-compte"));
previewTarif5010?.addEventListener("click", () => openDocumentPreview("tarif-50-plus-10"));
previewCatalogue2026?.addEventListener("click", () => openDocumentPreview("catalogue-2026"));
prospectionCommercialFilter.addEventListener("change", renderProspectionRecords);
prospectionStatusFilter?.addEventListener("change", renderProspectionRecords);
prospectionAddButton.addEventListener("click", addProspectionRecord);
prospectionExportButton.addEventListener("click", exportProspectionRecords);
prospectionImportFile?.addEventListener("change", importProspectionFile);
prospectionList.addEventListener("click", (event) => {
  const dismissButton = event.target.closest("[data-dismiss-prospect]");
  if (dismissButton) {
    event.preventDefault();
    event.stopPropagation();
    dismissProspectionCard(dismissButton.dataset.dismissProspect);
    return;
  }
  const saveButton = event.target.closest("[data-save-prospect]");
  if (saveButton) saveProspectionCard(saveButton);
});
tarifSendForm.addEventListener("submit", sendTarif);
tarifClientSearch?.addEventListener("input", (event) => handleTarifClientSearch(event.target.value));
tarifClientSearch?.addEventListener("change", (event) => handleTarifClientSearch(event.target.value, true));
tarifClientSearch?.addEventListener("blur", (event) => {
  handleTarifClientSearch(event.target.value, true);
  setTimeout(() => tarifClientSuggestions?.classList.remove("is-open"), 120);
});
tarifClientSuggestions?.addEventListener("click", (event) => {
  const index = event.target.closest("[data-tarif-client-index]")?.dataset.tarifClientIndex;
  if (index === undefined) return;
  const client = getTarifClientMatches(tarifClientSearch?.value || "")[Number(index)];
  if (client) selectTarifClient(client);
});
sendSelectedPromotions.addEventListener("click", () => sendPromotions());
promotionClientSearch?.addEventListener("input", (event) => handlePromotionClientSearch(event.target.value));
promotionClientSearch?.addEventListener("change", (event) => handlePromotionClientSearch(event.target.value, true));
promotionClientSearch?.addEventListener("blur", (event) => {
  handlePromotionClientSearch(event.target.value, true);
  setTimeout(() => promotionClientSuggestions?.classList.remove("is-open"), 120);
});
["mousedown", "touchstart"].forEach((eventName) => {
  promotionClientSuggestions?.addEventListener(eventName, (event) => {
    if (event.target.closest("[data-promotion-client-index]")) event.preventDefault();
  }, { passive: false });
});
promotionClientSuggestions?.addEventListener("click", (event) => {
  const index = event.target.closest("[data-promotion-client-index]")?.dataset.promotionClientIndex;
  if (index === undefined) return;
  const client = getPromotionClientMatches(promotionClientSearch?.value || "")[Number(index)];
  if (client) selectPromotionClient(client);
});
promotionHistory?.addEventListener("click", (event) => {
  const id = event.target.closest("[data-delete-promotion-history]")?.dataset.deletePromotionHistory;
  if (id) deletePromotionHistoryItem(id);
});
refreshPromotionsButtons.forEach((button) => {
  button.addEventListener("click", () => refreshPromotionsFromDrive(true));
});
promotionGrid.addEventListener("click", (event) => {
  const previewId = event.target.closest("[data-preview-promotion]")?.dataset.previewPromotion;
  const sendId = event.target.closest("[data-send-promotion]")?.dataset.sendPromotion;
  if (previewId) openPromotionPreview(previewId);
  if (sendId) sendPromotions(sendId);
});
closePromotionModal.addEventListener("click", closePromotionPreview);
openPromotionExternal?.addEventListener("click", openCurrentPreviewExternal);
problemForm?.addEventListener("submit", sendProblemReportDraft);
displayModeToggle.addEventListener("click", toggleDisplayMode);
tabletMenuToggle?.addEventListener("click", toggleTabletMenu);
tabletMenuBackdrop?.addEventListener("click", () => setTabletMenuOpen(false));
themeToggle?.addEventListener("click", toggleThemeMode);
window.addEventListener("resize", () => {
  placeHeaderActionsForNavigation();
  if (!usesCompactNavigation()) setTabletMenuOpen(false);
});
globalSearchInput?.addEventListener("input", renderGlobalSearchResults);
globalSearchResults?.addEventListener("click", (event) => {
  const resultButton = event.target.closest("[data-global-result]");
  if (!resultButton) return;
  openGlobalSearchResult(Number(resultButton.dataset.globalResult));
});
globalSearchInput?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const first = globalSearchResults?._results?.[0];
  if (!first) return;
  event.preventDefault();
  openGlobalSearchResult(0);
});
visitNextAction?.addEventListener("change", setVisitActionVisibility);
logoutButton.addEventListener("click", logoutCurrentSession);
loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitLogin();
});
forgotPasswordButton.addEventListener("click", openPasswordReset);
backToLoginButton.addEventListener("click", closePasswordReset);
passwordResetRequestForm.addEventListener("submit", requestPasswordReset);
passwordResetConfirmForm.addEventListener("submit", confirmPasswordReset);
toggleLoginPassword?.addEventListener("click", togglePasswordVisibility);
loginPassword.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    submitLogin();
  }
});
loginId.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loginPassword.focus();
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".search-block")) {
    clientSuggestions.classList.remove("is-open");
  }
  if (!event.target.closest(".prenet-search-block")) {
    prenetClientSuggestions.classList.remove("is-open");
  }
  if (!event.target.closest(".notes-search")) {
    notesClientSuggestions.classList.remove("is-open");
  }
  if (!event.target.closest(".global-search")) {
    globalSearchResults?.classList.add("is-hidden");
  }
  if (!event.target.closest(".client360-search")) {
    client360Suggestions?.classList.remove("is-open");
  }
  if (!event.target.closest(".offre-prix-search-block")) {
    offrePrixClientSuggestions?.classList.remove("is-open");
  }
  if (!event.target.closest(".admin-order-search-block")) {
    adminOrderClientSuggestions?.classList.remove("is-open");
  }
  if (!event.target.closest(".stock-alert-search-block")) {
    stockAlertSuggestions?.classList.remove("is-open");
  }
});

setupVoiceNotes();
updateOfflineStatus();
// Les seuils d'alerte stock sont charges apres connexion (voir showApp), jamais avant :
// un appel non authentifie echouerait de toute facon (action reservee a l'admin) et ne
// ferait qu'ajouter une charge/erreur de synchro inutile sur l'ecran de connexion.
window.addEventListener("online", () => {
  updateOfflineStatus();
  if (!currentSessionToken) return;
  const activeId = document.querySelector(".tab-button.is-active")?.id || "";
  if (activeId === "antiErosionTab") loadAntiErosion(true);
  else if (activeId === "historyTab") loadDeliveryOrderHistory(true);
  else if (activeId === "statsTab") loadClientArticleStatsFromDrive();
  else loadDashboardStatsFromDrive();
});
window.addEventListener("offline", updateOfflineStatus);
setDisplayMode(localStorage.getItem(displayModeStorageKey) === "tablet" ? "tablet" : "pc");
setThemeMode(localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light");
setVisitActionVisibility();
restoreSession();
