import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bolt,
  Check,
  ChevronRight,
  Clock3,
  Cloud,
  CloudSun,
  FileImage,
  Gauge,
  Lightbulb,
  Leaf,
  LoaderCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wind,
  X,
} from "lucide-react";
import {
  CartesianGrid,
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const API = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const DEMO_MONTHLY_CONSUMPTION = 486;
const DEMO_CONSUMPTION = {
  day: [
    { period: "Mon", units: 14.8 },
    { period: "Tue", units: 16.3 },
    { period: "Wed", units: 15.2 },
    { period: "Thu", units: 17.4 },
    { period: "Fri", units: 18.1 },
    { period: "Sat", units: 16.7 },
    { period: "Sun", units: 17.9 },
  ],
  week: [
    { period: "Week 1", units: 108 },
    { period: "Week 2", units: 116 },
    { period: "Week 3", units: 124 },
    { period: "Week 4", units: 138 },
  ],
  month: [
    { period: "Jul", units: 421 },
    { period: "Aug", units: 446 },
    { period: "Sep", units: 432 },
    { period: "Oct", units: 468 },
    { period: "Nov", units: 452 },
    { period: "Dec", units: DEMO_MONTHLY_CONSUMPTION },
  ],
};
const DEMO_APPLIANCE_BREAKDOWN = [
  { name: "Cooling", units: 184 },
  { name: "Refrigeration", units: 126 },
  { name: "Lighting", units: 98 },
  { name: "Other equipment", units: 78 },
];
const CHART_COLORS = ["#0f6847", "#18885c", "#42a477", "#78bd96", "#acd5bb", "#d9a441"];
const SEASONS = ["Summer", "Monsoon", "Winter", "Spring", "Autumn", "Other"];
const DASHBOARD_NAVIGATION = [
  { label: "Overview", href: "#overview", icon: <Gauge className="h-4 w-4" /> },
  { label: "Bill upload", href: "#bill-upload", icon: <Upload className="h-4 w-4" /> },
  { label: "Seasonal settings", href: "#season", icon: <Leaf className="h-4 w-4" /> },
  { label: "Analysis", href: "#analysis", icon: <Bolt className="h-4 w-4" /> },
  { label: "Appliance calculator", href: "#calculator", icon: <Plus className="h-4 w-4" /> },
  { label: "Predictions", href: "#predictions", icon: <ArrowUpRight className="h-4 w-4" /> },
  { label: "Wastage", href: "#wastage", icon: <Wind className="h-4 w-4" /> },
  { label: "Solar & battery", href: "#solar", icon: <Sun className="h-4 w-4" /> },
  { label: "Recommendations", href: "#recommendations", icon: <Lightbulb className="h-4 w-4" /> },
];
const exactCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const DEMO_ANALYSIS_MONTHS = [
  { period: "Jul 2026", month: "Jul", year: 2026, units: 421 },
  { period: "Aug 2026", month: "Aug", year: 2026, units: 446 },
  { period: "Sep 2026", month: "Sep", year: 2026, units: 432 },
  { period: "Oct 2026", month: "Oct", year: 2026, units: 468 },
  { period: "Nov 2026", month: "Nov", year: 2026, units: 452 },
  { period: "Dec 2026", month: "Dec", year: 2026, units: 486 },
];
const DEMO_ANALYSIS_YEARS = [
  { period: "2022", units: 4340 },
  { period: "2023", units: 4610 },
  { period: "2024", units: 4840 },
  { period: "2025", units: 5170 },
  { period: "2026", units: 5420 },
];
const DEMO_FORECAST_MONTHS = [421, 446, 432, 468, 452, 486];
const FORECAST_MIN_HISTORY_MONTHS = 3;
const FORECAST_HIGH_USE_MULTIPLIER = 1.2;
const WASTAGE_CATEGORIES = [
  { key: "lighting", label: "Lights", icon: <Sun className="h-4 w-4" /> },
  { key: "fans", label: "Fans", icon: <Wind className="h-4 w-4" /> },
  { key: "ac", label: "Air conditioning", icon: <CloudSun className="h-4 w-4" /> },
  { key: "equipment", label: "Other equipment", icon: <Bolt className="h-4 w-4" /> },
];
const DEFAULT_WASTAGE_PROFILE = {
  opening_time: "09:00",
  closing_time: "21:00",
  loads: {
    lighting: { watts: 100, hours_after_close: 1 },
    fans: { watts: 100, hours_after_close: 2 },
    ac: { watts: 1200, hours_after_close: 1 },
    equipment: { watts: 150, hours_after_close: 2 },
  },
};
const DEFAULT_SOLAR_PROFILE = {
  monthly_consumption: DEMO_MONTHLY_CONSUMPTION,
  rooftop_area: 40,
  tariff: 8.5,
  backup_hours: 0,
  critical_load_kw: 1,
  solar_cost_per_kw: 55000,
  battery_cost_per_kwh: 25000,
  solar_yield_per_kw_month: 120,
  area_per_kw: 6,
  grid_emissions_factor: 0.716,
  system_lifetime_years: 25,
};

function getClosedHours(openingTime, closingTime) {
  const toMinutes = (time) => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
    if (!match) return null;
    const [, hours, minutes] = match;
    return Number(hours) * 60 + Number(minutes);
  };
  const opening = toMinutes(openingTime);
  const closing = toMinutes(closingTime);
  if (opening === null || closing === null) return 0;
  const openDuration = (closing - opening + 1440) % 1440 || 1440;
  return (1440 - openDuration) / 60;
}

function parseBillingMonth(period) {
  const isoDate = period.match(/\b(20\d{2})[-/.](0?[1-9]|1[0-2])\b/);
  if (isoDate) {
    const year = Number(isoDate[1]);
    const month = Number(isoDate[2]);
    return { key: `${year}-${String(month).padStart(2, "0")}`, year, month };
  }

  const monthNames = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
    apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
    aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10,
    october: 10, nov: 11, november: 11, dec: 12, december: 12,
  };
  const namedMonth = period.match(/\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b[^\d]{0,8}(20\d{2})\b/i);
  if (namedMonth) {
    const month = monthNames[namedMonth[1].toLowerCase()];
    const year = Number(namedMonth[2]);
    return { key: `${year}-${String(month).padStart(2, "0")}`, year, month };
  }

  const firstDate = period.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (firstDate) {
    const month = Number(firstDate[2]);
    const year = Number(firstDate[3]);
    if (month >= 1 && month <= 12) {
      return { key: `${year}-${String(month).padStart(2, "0")}`, year, month };
    }
  }
  return null;
}

function buildBillAnalysis(bills) {
  const monthly = new Map();
  for (const bill of bills) {
    const parsed = parseBillingMonth(bill.period);
    if (!parsed) continue;
    const current = monthly.get(parsed.key) || {
      period: new Date(parsed.year, parsed.month - 1).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      }),
      year: parsed.year,
      month: parsed.month,
      units: 0,
      amount: 0,
    };
    current.units += Number(bill.units);
    current.amount += Number(bill.amount);
    monthly.set(parsed.key, current);
  }
  const monthlyData = [...monthly.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([, values]) => values);
  const yearly = new Map();
  for (const item of monthlyData) {
    const current = yearly.get(item.year) || { period: String(item.year), units: 0, amount: 0 };
    current.units += item.units;
    current.amount += item.amount;
    yearly.set(item.year, current);
  }
  return {
    monthly: monthlyData,
    yearly: [...yearly.values()].sort((first, second) => Number(first.period) - Number(second.period)),
  };
}

function buildDemoForecastHistory(now = new Date()) {
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - DEMO_FORECAST_MONTHS.length, 1);
  return DEMO_FORECAST_MONTHS.map((units, index) => {
    const date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
    return {
      period: date.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      units,
    };
  });
}

function forecastNextMonth(months) {
  const history = months.slice(-6);
  const monthIndexes = history.map((item) => item.year * 12 + item.month - 1);
  const meanIndex = monthIndexes.reduce((total, value) => total + value, 0) / history.length;
  const meanUnits = history.reduce((total, item) => total + item.units, 0) / history.length;
  const variance = monthIndexes.reduce((total, value) => total + (value - meanIndex) ** 2, 0);
  const slope = variance
    ? history.reduce(
        (total, item, index) => total + (monthIndexes[index] - meanIndex) * (item.units - meanUnits),
        0,
      ) / variance
    : 0;
  const last = history[history.length - 1];
  const nextIndex = last.year * 12 + last.month;
  const nextDate = new Date(Math.floor(nextIndex / 12), nextIndex % 12, 1);
  const recent = history.slice(-3);
  return {
    history,
    units: Math.max(0, meanUnits + slope * (nextIndex - meanIndex)),
    latestUnits: last.units,
    recentAverage: recent.reduce((total, item) => total + item.units, 0) / recent.length,
    period: nextDate.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
  };
}

function defaultSolarConsumption(bills) {
  const monthly = buildBillAnalysis(bills).monthly;
  if (monthly.length) {
    return monthly.reduce((total, item) => total + item.units, 0) / monthly.length;
  }
  return bills[0]?.units ?? DEMO_MONTHLY_CONSUMPTION;
}

function getSolarProfileState(bills, savedProfile, fallbackTariff) {
  if (savedProfile) {
    return { profile: savedProfile, isSaved: true, consumptionSource: "saved inputs" };
  }
  const parsedTariff = Number(fallbackTariff);
  const hasDatedMonthlyBills = buildBillAnalysis(bills).monthly.length > 0;
  return {
    profile: {
      ...DEFAULT_SOLAR_PROFILE,
      monthly_consumption: defaultSolarConsumption(bills),
      tariff: bills[0]?.tariff ?? (Number.isFinite(parsedTariff) && parsedTariff >= 0 ? parsedTariff : 8),
    },
    isSaved: false,
    consumptionSource: hasDatedMonthlyBills
      ? "verified bill history"
      : bills.length
        ? "latest verified bill"
        : "demo input",
  };
}

function buildApiUrl(path) {
  if (!API) {
    const error = new Error("VITE_API_URL is not configured. Set it to the deployed Flask API base URL.");
    console.error("[WattWise API] Missing VITE_API_URL.", error);
    throw error;
  }

  const base = API;
  const endpoint = `/${String(path).replace(/^\/+/, "")}`;
  const normalizedEndpoint = /\/api$/i.test(base)
    ? endpoint.replace(/^\/api(?=\/|$)/i, "")
    : endpoint;
  return `${base}${normalizedEndpoint}`;
}

async function request(path, options) {
  const method = options?.method || "GET";
  const url = buildApiUrl(path);
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    console.error("[WattWise API] Fetch failed; check network access and CORS.", {
      method,
      url,
      origin: window.location.origin,
      error,
    });
    if (error instanceof TypeError) {
      throw new Error(
        `Unable to reach the WattWise API at ${url}. Check the network and CORS configuration for ${window.location.origin}.`,
      );
    }
    throw error;
  }
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const payload = await response.json();
      message = payload?.error || message;
    } catch (error) {
      console.error("[WattWise API] Could not parse the error response.", {
        method,
        url,
        status: response.status,
        error,
      });
    }
    console.error("[WattWise API] Request returned an HTTP error.", {
      method,
      url,
      status: response.status,
      statusText: response.statusText,
      message,
    });
    throw new Error(message);
  }
  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch (error) {
    console.error("[WattWise API] Response was not valid JSON.", {
      method,
      url,
      status: response.status,
      error,
    });
    throw new Error(`The WattWise API returned invalid JSON for ${method} ${url}.`);
  }
}

async function checkApiHealth() {
  const health = await request("/health");
  if (health?.status !== "ok") {
    console.error("[WattWise API] Health check returned an unexpected response.", {
      url: buildApiUrl("/health"),
      response: health,
    });
    throw new Error("The WattWise API health check returned an unexpected response.");
  }
}

function isApiConnectionError(error) {
  return error instanceof Error && error.message.startsWith("Unable to reach the WattWise API");
}

function App() {
  const [bills, setBills] = useState([]);
  const [appliances, setAppliances] = useState([]);
  const [booting, setBooting] = useState(true);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [appError, setAppError] = useState("");
  const [billForm, setBillForm] = useState({ units: "", amount: "", period: "", tariff: "" });
  const [billSaving, setBillSaving] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [scanError, setScanError] = useState("");
  const [selectedSeason, setSelectedSeason] = useState(null);
  const [seasonDraft, setSeasonDraft] = useState("");
  const [seasonSaving, setSeasonSaving] = useState(false);
  const [seasonError, setSeasonError] = useState("");
  const [seasonMessage, setSeasonMessage] = useState("");
  const [tariff, setTariff] = useState(() => localStorage.getItem("wattwise-tariff") || "8");
  const [chartRange, setChartRange] = useState("month");
  const [wastageProfile, setWastageProfile] = useState(DEFAULT_WASTAGE_PROFILE);
  const [wastageProfileIsDemo, setWastageProfileIsDemo] = useState(true);
  const [wastageSaving, setWastageSaving] = useState(false);
  const [wastageError, setWastageError] = useState("");
  const [wastageMessage, setWastageMessage] = useState("");
  const [solarProfile, setSolarProfile] = useState(DEFAULT_SOLAR_PROFILE);
  const [solarProfileIsSaved, setSolarProfileIsSaved] = useState(false);
  const [solarConsumptionSource, setSolarConsumptionSource] = useState("demo input");
  const [solarSaving, setSolarSaving] = useState(false);
  const [solarError, setSolarError] = useState("");
  const [solarMessage, setSolarMessage] = useState("");
  const [applianceForm, setApplianceForm] = useState({
    name: "",
    wattage: "",
    quantity: "1",
    hours_per_day: "",
  });
  const [applianceSaving, setApplianceSaving] = useState(false);
  const [applianceError, setApplianceError] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const [activeNavigation, setActiveNavigation] = useState(() => window.location.hash || "#overview");
  const fileInput = useRef(null);

  const refreshRecords = async () => {
    const [savedBills, savedAppliances, profileResponse, solarResponse, seasonResponse] = await Promise.all([
      request("/bills"),
      request("/appliances"),
      request("/wastage-profile"),
      request("/solar-profile"),
      request("/season"),
    ]);
    setBills(savedBills);
    setAppliances(savedAppliances);
    setWastageProfile(profileResponse.profile || DEFAULT_WASTAGE_PROFILE);
    setWastageProfileIsDemo(!profileResponse.profile);
    const solar = getSolarProfileState(savedBills, solarResponse.profile, tariff);
    setSolarProfile(solar.profile);
    setSolarProfileIsSaved(solar.isSaved);
    setSolarConsumptionSource(solar.consumptionSource);
    setSelectedSeason(seasonResponse.season);
    setSeasonDraft(seasonResponse.season || "");
  };

  useEffect(() => {
    let mounted = true;
    const connect = async () => {
      try {
        await checkApiHealth();
        if (!mounted) return;
        setBackendStatus("connected");
        await refreshRecords();
        if (mounted) setAppError("");
      } catch (error) {
        if (!mounted) return;
        setBackendStatus(isApiConnectionError(error) ? "unavailable" : "error");
        setAppError(error.message);
      } finally {
        if (mounted) setBooting(false);
      }
    };
    connect();
    return () => {
      mounted = false;
    };
  }, []);

  const retryBackend = async () => {
    setBooting(true);
    setBackendStatus("checking");
    setAppError("");
    try {
      await checkApiHealth();
      setBackendStatus("connected");
      await refreshRecords();
    } catch (error) {
      setBackendStatus(isApiConnectionError(error) ? "unavailable" : "error");
      setAppError(error.message);
    } finally {
      setBooting(false);
    }
  };

  useEffect(() => {
    const updateActiveNavigation = () => setActiveNavigation(window.location.hash || "#overview");
    window.addEventListener("hashchange", updateActiveNavigation);
    return () => window.removeEventListener("hashchange", updateActiveNavigation);
  }, []);

  const latestBill = bills[0];
  const previousBill = bills[1];
  const backendStatusLabel =
    backendStatus === "connected"
      ? "Backend Connected"
      : booting || backendStatus === "checking"
        ? "Checking backend…"
        : backendStatus === "unavailable"
          ? "Backend Unavailable"
          : "Backend Error";
  const backendStatusDot =
    backendStatus === "connected"
      ? "bg-emerald-300"
      : booting || backendStatus === "checking"
        ? "animate-pulse bg-amber-300"
        : "bg-rose-400";
  const applianceEstimate = useMemo(
    () =>
      appliances.reduce(
        (total, appliance) =>
          total + (appliance.wattage * appliance.quantity * appliance.hours_per_day * 30) / 1000,
        0,
      ),
    [appliances],
  );
  const estimatedCost = applianceEstimate * Math.max(Number(tariff) || 0, 0);
  const dashboardConsumption = latestBill?.units ?? DEMO_MONTHLY_CONSUMPTION;
  const billEstimateRate = latestBill?.tariff ?? Math.max(Number(tariff) || 0, 0);
  const billEstimate = dashboardConsumption * billEstimateRate;
  const efficiencyScore = bills.length === 0 && appliances.length === 0 ? 78 : null;
  const chartData = useMemo(
    () =>
      chartRange === "month" && bills.length
        ? [...bills].reverse().map((bill) => ({ period: bill.period, units: bill.units }))
        : DEMO_CONSUMPTION[chartRange],
    [bills, chartRange],
  );
  const chartUsesDemoData = chartRange !== "month" || bills.length === 0;
  const applianceBreakdown = useMemo(
    () =>
      appliances.length
        ? appliances.map((appliance) => ({
            name: appliance.name,
            units: (appliance.wattage * appliance.quantity * appliance.hours_per_day * 30) / 1000,
          }))
        : DEMO_APPLIANCE_BREAKDOWN,
    [appliances],
  );
  const breakdownTotal = applianceBreakdown.reduce((total, item) => total + item.units, 0);
  const breakdownHasUsage = breakdownTotal > 0;
  const breakdownUsesDemoData = appliances.length === 0;
  const billAnalysis = useMemo(() => buildBillAnalysis(bills), [bills]);
  const datedBillCount = bills.filter((bill) => parseBillingMonth(bill.period)).length;
  const undatedBillCount = bills.length - datedBillCount;
  const hasActualMonthlyComparison = billAnalysis.monthly.length >= 2;
  const analysisUsesDemoCharts = !hasActualMonthlyComparison;
  const verifiedUnitsTotal = bills.reduce((total, bill) => total + Number(bill.units), 0);
  const verifiedAmountTotal = bills.reduce((total, bill) => total + Number(bill.amount), 0);
  const sampleUnitsTotal = DEMO_ANALYSIS_MONTHS.reduce((total, month) => total + month.units, 0);
  const sampleAmountTotal = sampleUnitsTotal * 8.5;
  const analysisUnitsTotal = bills.length ? verifiedUnitsTotal : sampleUnitsTotal;
  const analysisAmountTotal = bills.length ? verifiedAmountTotal : sampleAmountTotal;
  const averageCostPerUnit = analysisUnitsTotal > 0 ? analysisAmountTotal / analysisUnitsTotal : 0;
  const closedHours = getClosedHours(wastageProfile.opening_time, wastageProfile.closing_time);
  const wastageDailyBreakdown = WASTAGE_CATEGORIES.map((category) => {
    const load = wastageProfile.loads[category.key];
    const watts = Number(load.watts) || 0;
    const hours = Number(load.hours_after_close) || 0;
    return {
      ...category,
      watts,
      hours,
      dailyKwh: (watts * hours) / 1000,
      monthlyKwh: (watts * hours * 30) / 1000,
    };
  });
  const wastageDailyKwh = wastageDailyBreakdown.reduce((total, load) => total + load.dailyKwh, 0);
  const wastageMonthlyKwh = wastageDailyKwh * 30;
  const wastageBaseline = billAnalysis.monthly.length
    ? billAnalysis.monthly.reduce((total, item) => total + item.units, 0) / billAnalysis.monthly.length
    : latestBill?.units ?? DEMO_MONTHLY_CONSUMPTION;
  const wastageBaselineIsDemo = bills.length === 0;
  const wastagePercentage = wastageBaseline > 0 ? (wastageMonthlyKwh / wastageBaseline) * 100 : 0;
  const wastageTariff = latestBill?.tariff ?? Math.max(Number(tariff) || 0, 0);
  const dailyWastageCost = wastageDailyKwh * wastageTariff;
  const monthlyWastageCost = wastageMonthlyKwh * wastageTariff;
  const wastageInputExceedsClosedHours = wastageDailyBreakdown.some((load) => load.hours > closedHours);
  const largestWastageSource = [...wastageDailyBreakdown].sort((first, second) => second.dailyKwh - first.dailyKwh)[0];
  const wastageSuggestions = wastageDailyBreakdown
    .filter((load) => load.watts > 0 && load.hours > 0)
    .map((load) => {
      const suggestions = {
        lighting: "Add lights to the closing checklist and switch off unused signs and display lighting.",
        fans: "Switch off fans when the shop closes; consider timers where staff regularly forget.",
        ac: "Set an AC shutdown timer and check doors and windows before closing.",
        equipment: "Use a shutdown checklist or switched power strips for non-essential equipment.",
      };
      return { key: load.key, text: suggestions[load.key] };
    });
  const solarMonthlyConsumption = Math.max(Number(solarProfile.monthly_consumption) || 0, 0);
  const solarTariff = Math.max(Number(solarProfile.tariff) || 0, 0);
  const solarYieldPerKw = Math.max(Number(solarProfile.solar_yield_per_kw_month) || 0, 0);
  const solarAreaPerKw = Math.max(Number(solarProfile.area_per_kw) || 0, 0);
  const solarTargetCapacity = solarYieldPerKw > 0 ? solarMonthlyConsumption / solarYieldPerKw : 0;
  const solarRoofCapacity = solarAreaPerKw > 0
    ? Math.max(Number(solarProfile.rooftop_area) || 0, 0) / solarAreaPerKw
    : 0;
  const solarCapacity = Math.min(solarTargetCapacity, solarRoofCapacity);
  const solarMonthlyGeneration = solarCapacity * solarYieldPerKw;
  const solarOffsetKwh = Math.min(solarMonthlyConsumption, solarMonthlyGeneration);
  const solarMonthlySavings = solarOffsetKwh * solarTariff;
  const solarYearlySavings = solarMonthlySavings * 12;
  const solarInstallationCost = solarCapacity * Math.max(Number(solarProfile.solar_cost_per_kw) || 0, 0);
  const batteryCapacity = Math.max(Number(solarProfile.backup_hours) || 0, 0)
    * Math.max(Number(solarProfile.critical_load_kw) || 0, 0);
  const batteryRequired = batteryCapacity > 0;
  const batteryCost = batteryCapacity * Math.max(Number(solarProfile.battery_cost_per_kwh) || 0, 0);
  const solarPlusBatteryCost = solarInstallationCost + batteryCost;
  const solarPaybackYears = solarYearlySavings > 0 ? solarInstallationCost / solarYearlySavings : null;
  const solarPlusBatteryPaybackYears = solarYearlySavings > 0 ? solarPlusBatteryCost / solarYearlySavings : null;
  const solarLifetime = Math.max(Number(solarProfile.system_lifetime_years) || 0, 0);
  const solarRoi = solarInstallationCost > 0
    ? ((solarYearlySavings * solarLifetime - solarInstallationCost) / solarInstallationCost) * 100
    : null;
  const solarPlusBatteryRoi = solarPlusBatteryCost > 0
    ? ((solarYearlySavings * solarLifetime - solarPlusBatteryCost) / solarPlusBatteryCost) * 100
    : null;
  const solarCarbonReduction = solarOffsetKwh
    * 12
    * Math.max(Number(solarProfile.grid_emissions_factor) || 0, 0);
  const solarRoofLimited = solarRoofCapacity < solarTargetCapacity;
  const solarOperatingHours = Math.max(24 - closedHours, 0);
  const solarConsumptionSourceLabel = {
    "demo input": "Demo reference (editable)",
    "verified bill history": "Average of dated verified bills",
    "latest verified bill": "Latest verified bill reading",
    "your entered input": "Manually entered consumption",
    "saved inputs": "Saved consumption input",
  }[solarConsumptionSource] || "User input";
  const solarRecommendation = batteryRequired
    ? `If outage backup is essential, solar plus a ${number.format(batteryCapacity)} kWh battery matches your stated ${number.format(Number(solarProfile.backup_hours) || 0)}-hour need for a ${number.format(Number(solarProfile.critical_load_kw) || 0)} kW critical load. Your shop is open about ${number.format(solarOperatingHours)} hours/day; confirm that backup duration fits the essential loads you need covered. Solar-only remains cheaper for bill savings alone.`
    : "Solar-only is the lower-cost fit for the inputs provided. No backup hours were requested, so a battery adds no modeled bill savings and is not included in the cost-effective option.";
  const comparisonSeries = hasActualMonthlyComparison ? billAnalysis.monthly : DEMO_ANALYSIS_MONTHS;
  const comparisonCurrent = comparisonSeries[comparisonSeries.length - 1];
  const comparisonPrevious = comparisonSeries[comparisonSeries.length - 2];
  const consumptionChange =
    ((comparisonCurrent.units - comparisonPrevious.units) / comparisonPrevious.units) * 100;
  const highMonths = [...(billAnalysis.monthly.length ? billAnalysis.monthly : DEMO_ANALYSIS_MONTHS)]
    .sort((first, second) => second.units - first.units);
  const yearlyChartData = hasActualMonthlyComparison ? billAnalysis.yearly : DEMO_ANALYSIS_YEARS;
  const forecastUsesDemoData = billAnalysis.monthly.length < FORECAST_MIN_HISTORY_MONTHS;
  const forecast = forecastNextMonth(
    forecastUsesDemoData ? buildDemoForecastHistory() : billAnalysis.monthly,
  );
  const forecastChange = forecast.latestUnits > 0
    ? ((forecast.units - forecast.latestUnits) / forecast.latestUnits) * 100
    : null;
  const forecastDirection = forecastChange === null || Math.abs(forecastChange) < 0.5
    ? "about the same"
    : forecastChange > 0
      ? "increase"
      : "decrease";
  const forecastIsHigh = forecast.units >= forecast.recentAverage * FORECAST_HIGH_USE_MULTIPLIER;
  const latestDatedMonth = billAnalysis.monthly[billAnalysis.monthly.length - 1];
  const latestDatedTariff = latestDatedMonth
    ? bills.find((bill) => parseBillingMonth(bill.period)?.key === `${latestDatedMonth.year}-${String(latestDatedMonth.month).padStart(2, "0")}` && bill.tariff !== null && bill.tariff !== undefined)?.tariff
    : null;
  const forecastRate = forecastUsesDemoData
    ? 8.5
    : latestDatedTariff ?? averageCostPerUnit;
  const forecastRateSource = forecastUsesDemoData
    ? "illustrative ₹8.50/kWh demo rate"
    : latestDatedTariff !== null && latestDatedTariff !== undefined
      ? "latest dated bill tariff"
      : "weighted average saved bill amount per kWh";
  const forecastAmount = forecast.units * forecastRate;
  const forecastChartData = [
    ...forecast.history.map((item, index) => ({
      period: item.period,
      actual: item.units,
      forecast: index === forecast.history.length - 1 ? item.units : null,
    })),
    { period: forecast.period, actual: null, forecast: forecast.units },
  ];
  const usageChange =
    latestBill && previousBill
      ? ((latestBill.units - previousBill.units) / previousBill.units) * 100
      : null;
  const analysisInsights = useMemo(() => {
    if (!bills.length) {
      return [
        `Sample consumption increased ${number.format(Math.abs(consumptionChange))}% from ${comparisonPrevious.period} to ${comparisonCurrent.period}. This is demo-only, not a measured usage trend.`,
        `The sample high-consumption month is ${highMonths[0].period} at ${number.format(highMonths[0].units)} kWh; sample totals use an illustrative ₹8.50/kWh rate.`,
      ];
    }
    if (hasActualMonthlyComparison) {
      const direction = consumptionChange > 0 ? "increased" : consumptionChange < 0 ? "decreased" : "stayed the same";
      const highMonthSummary = highMonths
        .slice(0, Math.min(3, highMonths.length))
        .map((month) => `${month.period} (${number.format(month.units)} kWh)`)
        .join(", ");
      const insights = [
        `Verified consumption ${direction} ${number.format(Math.abs(consumptionChange))}% from ${comparisonPrevious.period} to ${comparisonCurrent.period}.`,
        `Highest recorded months: ${highMonthSummary}.`,
        `Across all ${bills.length} saved bills, the weighted average cost is ${exactCurrency.format(averageCostPerUnit)} per kWh.`,
      ];
      if (undatedBillCount) {
        insights.push(`${undatedBillCount} bill${undatedBillCount === 1 ? " has" : "s have"} a period without a readable month and year; totals include ${undatedBillCount === 1 ? "it" : "them"}, but dated charts do not.`);
      }
      return insights;
    }
    const insights = [
      `Your ${bills.length} saved bill${bills.length === 1 ? " provides" : "s provide"} a verified total of ${number.format(verifiedUnitsTotal)} kWh and ${exactCurrency.format(verifiedAmountTotal)}.`,
      "There are not yet two dated billing months to compare. The month-over-month percentage and charts below use sample data only.",
    ];
    if (billAnalysis.monthly.length) {
      insights.push(`The highest dated month so far is ${highMonths[0].period} at ${number.format(highMonths[0].units)} kWh.`);
    }
    return insights;
  }, [
    bills,
    hasActualMonthlyComparison,
    consumptionChange,
    comparisonPrevious,
    comparisonCurrent,
    highMonths,
    averageCostPerUnit,
    undatedBillCount,
    verifiedUnitsTotal,
    verifiedAmountTotal,
    billAnalysis.monthly.length,
  ]);

  const updateAfterHoursLoad = (category, field, value) => {
    setWastageProfile((current) => ({
      ...current,
      loads: {
        ...current.loads,
        [category]: { ...current.loads[category], [field]: value },
      },
    }));
    setWastageMessage("");
  };

  const saveWastageProfile = async (event) => {
    event.preventDefault();
    setWastageSaving(true);
    setWastageError("");
    setWastageMessage("");
    try {
      const result = await request("/wastage-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(wastageProfile),
      });
      setWastageProfile(result.profile);
      setWastageProfileIsDemo(false);
      setWastageMessage("Shop hours and after-hours assumptions saved.");
    } catch (error) {
      setWastageError(error.message);
    } finally {
      setWastageSaving(false);
    }
  };

  const updateSolarInput = (field, value) => {
    setSolarProfile((current) => ({ ...current, [field]: value }));
    setSolarProfileIsSaved(false);
    setSolarError("");
    setSolarMessage("");
    if (field === "monthly_consumption") setSolarConsumptionSource("your entered input");
  };

  const saveSolarProfile = async (event) => {
    event.preventDefault();
    setSolarSaving(true);
    setSolarError("");
    setSolarMessage("");
    try {
      const inputs = Object.fromEntries(
        Object.entries(solarProfile).filter(([key]) => key !== "updated_at"),
      );
      const result = await request("/solar-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inputs),
      });
      setSolarProfile(result.profile);
      setSolarProfileIsSaved(true);
      setSolarConsumptionSource("saved inputs");
      setSolarMessage("Solar and battery assumptions saved.");
    } catch (error) {
      setSolarError(error.message);
    } finally {
      setSolarSaving(false);
    }
  };

  const updateBillField = (field, value) => {
    setBillForm((current) => ({ ...current, [field]: value }));
    setScanError("");
  };

  const saveBill = async (event) => {
    event.preventDefault();
    setScanError("");
    const units = Number(billForm.units);
    const amount = Number(billForm.amount);
    const period = billForm.period.trim();
    const tariffValue = billForm.tariff.trim() ? Number(billForm.tariff) : null;
    if (!billForm.units.trim() || !Number.isFinite(units) || units <= 0) {
      setScanError("Enter valid units consumed greater than zero.");
      return;
    }
    if (!billForm.amount.trim() || !Number.isFinite(amount) || amount < 0) {
      setScanError("Enter a valid bill amount of zero or more.");
      return;
    }
    if (!period) {
      setScanError("Enter the billing period before saving.");
      return;
    }
    if (tariffValue !== null && (!Number.isFinite(tariffValue) || tariffValue < 0)) {
      setScanError("Enter a valid non-negative tariff, or leave it blank.");
      return;
    }
    setBillSaving(true);
    try {
      const saved = await request("/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          units,
          amount,
          period,
          tariff: tariffValue,
        }),
      });
      const updatedBills = [saved, ...bills];
      setBills(updatedBills);
      if (!solarProfileIsSaved && ["demo input", "verified bill history", "latest verified bill"].includes(solarConsumptionSource)) {
        const solar = getSolarProfileState(updatedBills, null, saved.tariff ?? tariff);
        setSolarProfile(solar.profile);
        setSolarConsumptionSource(solar.consumptionSource);
      }
      if (saved.tariff !== null && saved.tariff !== undefined) updateTariff(String(saved.tariff));
      setBillForm({ units: "", amount: "", period: "", tariff: "" });
      setScanMessage("Verified bill saved to your records.");
    } catch (error) {
      setScanError(error.message);
    } finally {
      setBillSaving(false);
    }
  };

  const scanImage = async (file) => {
    if (!file) return;
    setScanMessage("");
    setScanError("");
    setBillForm({ units: "", amount: "", period: "", tariff: "" });
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "jpg", "jpeg", "png"].includes(extension)) {
      setScanError("Choose a PDF, JPG, JPEG, or PNG bill.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (!file.size) {
      setScanError("The selected file is empty. Choose another bill.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setScanError("The bill file must be 8 MB or smaller.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setScanBusy(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const result = await request("/ocr", { method: "POST", body: formData });
      setBillForm({
        units: result.fields.units || "",
        amount: result.fields.amount || "",
        period: result.fields.period || "",
        tariff: result.fields.tariff || "",
      });
      const found = Object.values(result.fields).filter(Boolean).length;
      setScanMessage(
        found
          ? `OCR found ${found} field${found === 1 ? "" : "s"}. Check and correct the values before saving.`
          : "OCR could not read these bill details. Enter them manually below.",
      );
    } catch (error) {
      setScanError(
        error.message.startsWith("Unable to reach the WattWise API")
          ? `${error.message} Manual entry is available below; saving requires the backend to be running.`
          : `${error.message} You can enter the bill details manually below.`,
      );
    } finally {
      setScanBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const saveSeason = async (event) => {
    event.preventDefault();
    if (!seasonDraft) return;
    setSeasonSaving(true);
    setSeasonError("");
    setSeasonMessage("");
    try {
      const saved = await request("/season", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ season: seasonDraft }),
      });
      setSelectedSeason(saved.season);
      setSeasonDraft(saved.season);
      setSeasonMessage("Your season has been saved. Recommendations are updated.");
    } catch (error) {
      setSeasonError(error.message);
    } finally {
      setSeasonSaving(false);
    }
  };

  const addAppliance = async (event) => {
    event.preventDefault();
    setApplianceError("");
    setApplianceSaving(true);
    try {
      const saved = await request("/appliances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...applianceForm,
          wattage: Number(applianceForm.wattage),
          quantity: Number(applianceForm.quantity),
          hours_per_day: Number(applianceForm.hours_per_day),
        }),
      });
      setAppliances((current) => [...current, saved]);
      setApplianceForm({ name: "", wattage: "", quantity: "1", hours_per_day: "" });
    } catch (error) {
      setApplianceError(error.message);
    } finally {
      setApplianceSaving(false);
    }
  };

  const removeAppliance = async (id) => {
    setRemovingId(id);
    setApplianceError("");
    try {
      await request(`/appliances/${id}`, { method: "DELETE" });
      setAppliances((current) => current.filter((appliance) => appliance.id !== id));
    } catch (error) {
      setApplianceError(error.message);
    } finally {
      setRemovingId(null);
    }
  };

  const updateTariff = (value) => {
    setTariff(value);
    localStorage.setItem("wattwise-tariff", value);
  };

  const recommendations = useMemo(() => {
    const items = [];
    if (latestBill && previousBill) {
      const seasonComparison = selectedSeason
        ? ` Compare appliance use during ${selectedSeason.toLowerCase()} with those billing periods.`
        : " Compare operating hours for those billing periods.";
      if (latestBill.units > previousBill.units) {
        items.push({
          title: "Review the latest increase",
          text: `Your latest verified bill is ${number.format(latestBill.units - previousBill.units)} kWh higher than the previous one.${seasonComparison}`,
          tag: "From your bills",
        });
      } else {
        items.push({
          title: "Keep tracking actual usage",
          text: `Your latest verified reading is ${number.format(Math.abs(latestBill.units - previousBill.units))} kWh ${latestBill.units < previousBill.units ? "lower" : "the same"} than the previous bill. Keep recording bills to build a useful trend.${selectedSeason ? ` Use your ${selectedSeason.toLowerCase()} setting when reviewing appliance schedules.` : ""}`,
          tag: "From your bills",
        });
      }
    } else if (latestBill) {
      items.push({
        title: "Add another bill to see a trend",
        text: "One verified bill is saved. Add your next bill to compare actual billing-period consumption.",
        tag: "Bill history",
      });
    } else {
      items.push({
        title: "Start with a verified bill",
        text: "Upload a bill or enter its reading manually to get a real consumption baseline.",
        tag: "Bill history",
      });
    }

    if (appliances.length) {
      const longest = [...appliances].sort((a, b) => b.hours_per_day - a.hours_per_day)[0];
      items.push({
        title: `Check ${longest.name} operating hours`,
        text: `You entered ${number.format(longest.hours_per_day)} hours per day for ${longest.quantity} unit${longest.quantity === 1 ? "" : "s"}. Try switching it off when not needed and compare the next verified bill.${selectedSeason ? ` Follow the ${selectedSeason.toLowerCase()} guidance below when planning its schedule.` : ""}`,
        tag: "From your appliances",
      });
    } else {
      items.push({
        title: "List your major appliances",
        text: "Add wattage and typical daily hours to estimate monthly use. The estimate stays separate from actual bill readings.",
        tag: "Appliance estimate",
      });
    }

    if (selectedSeason) {
      items.push({
        ...seasonRecommendation(selectedSeason),
        tag: `Seasonal guidance · ${selectedSeason}`,
      });
    }
    return items;
  }, [latestBill, previousBill, appliances, selectedSeason]);

  return (
    <div className="dashboard-shell min-h-screen text-slate-800">
      <aside className="dashboard-sidebar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col lg:flex">
        <a href="#overview" className="flex items-center gap-3 px-6 py-7" aria-label="WattWise SME home">
          <span className="brand-mark flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <Bolt className="h-6 w-6" fill="currentColor" />
          </span>
          <span>
            <span className="block text-base font-bold tracking-tight text-white">WattWise <span className="text-emerald-300">SME</span></span>
            <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.13em] text-emerald-100/55">ENERGY INTELLIGENCE</span>
          </span>
        </a>
        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 pb-5">
          <p className="mb-2 px-3 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-100/40">Workspace</p>
          <div className="space-y-1">
            {DASHBOARD_NAVIGATION.map((item) => (
              <a
                key={item.href}
                href={item.href}
                aria-current={activeNavigation === item.href ? "location" : undefined}
                onClick={() => setActiveNavigation(item.href)}
                className={`sidebar-link group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-50/75 transition ${activeNavigation === item.href ? "sidebar-link-active" : ""}`}
              >
                <span className="text-emerald-200/60 transition group-hover:text-emerald-100">{item.icon}</span>
                <span>{item.label}</span>
              </a>
            ))}
          </div>
        </nav>
        <div className="px-4 pb-5">
          <a href="#recommendations" className="sidebar-insight-card block rounded-2xl p-4 transition hover:bg-white/10">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-300/15 text-emerald-200"><Sparkles className="h-4 w-4" /></span>
            <span className="mt-3 block text-xs font-semibold text-white">Make energy work smarter</span>
            <span className="mt-1 block text-[10px] leading-4 text-emerald-100/55">Review practical recommendations</span>
          </a>
          <div className="mt-4 flex items-center gap-2 border-t border-white/10 px-2 pt-4 text-[10px] font-medium text-emerald-100/60">
            <span className={`h-2 w-2 rounded-full ${backendStatusDot}`} />
            {backendStatusLabel}
          </div>
        </div>
      </aside>

      <header className="mobile-header sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <a href="#overview" className="flex items-center gap-2.5" aria-label="WattWise SME home">
            <span className="brand-mark flex h-9 w-9 items-center justify-center rounded-xl text-white">
              <Bolt className="h-5 w-5" fill="currentColor" />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900">WattWise <span className="text-emerald-700">SME</span></span>
          </a>
          <a href="#recommendations" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Insights
          </a>
        </div>
      </header>

      <main id="overview" className="dashboard-main mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:ml-64 lg:px-8 lg:py-8 xl:px-10">
        <div className="dashboard-hero mb-6 flex flex-col justify-between gap-5 overflow-hidden rounded-3xl px-5 py-6 sm:px-7 sm:py-8 lg:flex-row lg:items-end lg:px-9">
          <div className="relative z-10">
            <p className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.19em] text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_0_4px_rgb(110_231_183_/_12%)]" />
              Small business energy dashboard
            </p>
            <h1 className="max-w-3xl text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-[2.25rem]">Good energy starts with good insight.</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50/70">Track verified electricity bills, set your current season, and estimate how your appliances use energy.</p>
          </div>
          <div className="relative z-10 flex items-center gap-2 self-start rounded-full border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur lg:self-auto">
            <span className={`h-2 w-2 rounded-full ${backendStatusDot}`} />
            {backendStatusLabel}
          </div>
          <div className="dashboard-hero-glow pointer-events-none absolute right-[-8%] top-[-60%] hidden h-[350px] w-[350px] rounded-full lg:block" />
        </div>

        <nav aria-label="Quick navigation" className="quick-navigation mb-5 flex gap-2 overflow-x-auto pb-2 lg:hidden">
          {DASHBOARD_NAVIGATION.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={activeNavigation === item.href ? "location" : undefined}
              onClick={() => setActiveNavigation(item.href)}
              className={`quick-nav-link inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition ${activeNavigation === item.href ? "quick-nav-link-active" : ""}`}
            >
              <span className="text-emerald-700">{item.icon}</span>{item.label}
            </a>
          ))}
        </nav>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5" aria-label="Energy overview">
          <MetricCard
            icon={<Bolt className="h-5 w-5" />}
            label="Electricity consumption"
            value={`${number.format(dashboardConsumption)} kWh`}
            detail={latestBill ? `${latestBill.period} · latest verified reading` : "Monthly demo profile · not a meter reading"}
            tint="green"
          />
          <MetricCard
            icon={<FileImage className="h-5 w-5" />}
            label="Current bill estimate"
            value={currency.format(billEstimate)}
            detail={`At ₹${billEstimateRate.toFixed(2)}/kWh · excludes other charges`}
            tint="blue"
          />
          <MetricCard
            icon={<Sun className="h-5 w-5" />}
            label="Latest verified bill"
            value={latestBill ? currency.format(latestBill.amount) : "—"}
            detail={latestBill ? `Actual bill amount · ${latestBill.period}${latestBill.tariff === null || latestBill.tariff === undefined ? "" : ` · ₹${latestBill.tariff}/kWh`}` : "Save a bill to show its actual amount"}
            tint="amber"
          />
          <MetricCard
            icon={<Sun className="h-5 w-5" />}
            label="Appliance-use estimate"
            value={appliances.length ? `${number.format(applianceEstimate)} kWh` : "—"}
            detail={appliances.length ? "Monthly estimate · not a meter reading" : "Add appliances in the calculator"}
            tint="violet"
          />
          <MetricCard
            icon={<Gauge className="h-5 w-5" />}
            label="Energy efficiency score"
            value={efficiencyScore === null ? "Not scored" : `${efficiencyScore}/100`}
            detail={efficiencyScore === null ? "Needs a comparable business benchmark" : "Demo score · illustrative only"}
            tint="green"
          />
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
          <article id="consumption-trends" className="panel-card scroll-mt-24 p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <SectionEyebrow>{chartUsesDemoData ? "Sample dashboard data" : "Verified bill readings"}</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Energy consumption</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {chartUsesDemoData
                    ? "Illustrative usage profile · replaced by your saved monthly bills."
                    : "Monthly kWh readings from electricity bills you verified and saved."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!chartUsesDemoData && usageChange !== null && Number.isFinite(usageChange) && (
                  <div className={`hidden items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold sm:inline-flex ${usageChange > 0 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                    {usageChange > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                    {number.format(Math.abs(usageChange))}% vs previous
                  </div>
                )}
                {chartUsesDemoData && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1.5 text-[10px] font-semibold text-amber-800">DEMO</span>
                )}
              </div>
            </div>
            <div className="mb-3 inline-flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Consumption chart period">
              {[
                ["day", "Daily"],
                ["week", "Weekly"],
                ["month", "Monthly"],
              ].map(([range, label]) => (
                <button
                  key={range}
                  type="button"
                  aria-pressed={chartRange === range}
                  onClick={() => setChartRange(range)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${chartRange === range ? "bg-white text-emerald-800 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {chartData.length > 0 ? (
              <div className="h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                    <CartesianGrid stroke="#e8eee9" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="period" tick={{ fill: "#829087", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#829087", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #e4ece5", fontSize: 12, boxShadow: "0 8px 24px #12321a12" }}
                      formatter={(value) => [`${number.format(value)} kWh`, chartUsesDemoData ? "Demo consumption" : "Verified use"]}
                    />
                    <Legend wrapperStyle={{ fontSize: 10, paddingTop: 4 }} />
                    <Line type="monotone" dataKey="units" name={chartUsesDemoData ? "Illustrative consumption" : "Verified bill use"} stroke="#0f6847" strokeWidth={3} dot={{ r: 4, fill: "#0f6847", strokeWidth: 2, stroke: "#fff" }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : null}
            <p className="mt-2 text-[11px] text-slate-400">
              {chartUsesDemoData
                ? "Demo figures are illustrative only and are not readings, forecasts, or saved business data."
                : "Source: saved electricity bills · one point per recorded billing period"}
            </p>
          </article>

          <article id="season" className="panel-card scroll-mt-24 overflow-hidden p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <SectionEyebrow>SEASONAL ENERGY SETTINGS</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Select Current Season</h2>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Leaf className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-2 text-sm leading-5 text-slate-500">
              Choose the current season to receive relevant energy usage insights and recommendations.
            </p>
            <form onSubmit={saveSeason} className="mt-4 space-y-3">
              <label className="block">
                <span className="form-label">Current season</span>
                <select
                  value={seasonDraft}
                  onChange={(event) => {
                    setSeasonDraft(event.target.value);
                    setSeasonError("");
                    setSeasonMessage("");
                  }}
                  className="form-input w-full"
                  aria-label="Select current season"
                >
                  <option value="">Select a season</option>
                  {SEASONS.map((season) => <option key={season} value={season}>{season}</option>)}
                </select>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500" aria-live="polite">
                  Currently selected: <span className="font-semibold text-slate-700">{selectedSeason || "Not selected"}</span>
                </p>
                <button
                  type="submit"
                  disabled={booting || seasonSaving || !seasonDraft}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {seasonSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save Season
                </button>
              </div>
            </form>
            {seasonError && <p role="alert" className="mt-3 text-xs">{seasonError}</p>}
            {seasonMessage && <p role="status" className="mt-3 text-xs">{seasonMessage}</p>}
          </article>
        </section>

        <section id="analysis" className="mt-5 scroll-mt-24 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <SectionEyebrow>Bill history analysis</SectionEyebrow>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Consumption &amp; cost trends</h2>
              <p className="mt-1 text-sm text-slate-500">Totals use all saved bills; date-based trends use periods that include a month and year.</p>
            </div>
            <span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold ${bills.length ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              {bills.length ? `${bills.length} VERIFIED BILL${bills.length === 1 ? "" : "S"}` : "SAMPLE DATA"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Bill analysis summary">
            <MetricCard
              icon={<Bolt className="h-5 w-5" />}
              label="Total consumption"
              value={`${number.format(analysisUnitsTotal)} kWh`}
              detail={bills.length ? `Across ${bills.length} saved bill${bills.length === 1 ? "" : "s"}` : "Sample total · Jul–Dec 2026"}
              tint="green"
            />
            <MetricCard
              icon={<FileImage className="h-5 w-5" />}
              label="Total bill amount"
              value={exactCurrency.format(analysisAmountTotal)}
              detail={bills.length ? "Sum of saved bill amounts" : "Sample total · illustrative only"}
              tint="blue"
            />
            <MetricCard
              icon={<Sun className="h-5 w-5" />}
              label="Average cost per unit"
              value={exactCurrency.format(averageCostPerUnit)}
              detail={bills.length ? "Total amount ÷ total kWh" : "Sample rate · ₹8.50/kWh"}
              tint="violet"
            />
            <MetricCard
              icon={consumptionChange >= 0 ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
              label="Change vs previous month"
              value={`${consumptionChange > 0 ? "+" : ""}${number.format(consumptionChange)}%`}
              detail={hasActualMonthlyComparison
                ? `${comparisonPrevious.period} → ${comparisonCurrent.period} · actual`
                : `Sample change · ${comparisonPrevious.month} to ${comparisonCurrent.month}`}
              tint={consumptionChange > 0 ? "amber" : "green"}
            />
            <MetricCard
              icon={<Gauge className="h-5 w-5" />}
              label="Highest-use month"
              value={`${number.format(highMonths[0].units)} kWh`}
              detail={billAnalysis.monthly.length ? highMonths[0].period : "Sample high month · Dec 2026"}
              tint="amber"
            />
          </div>

          {!hasActualMonthlyComparison && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
              {bills.length
                ? `Only ${billAnalysis.monthly.length} distinct dated billing month${billAnalysis.monthly.length === 1 ? "" : "s"} available. The comparison percentage and charts below are sample data, not a comparison against your bill${bills.length === 1 ? "" : "s"}.`
                : "No bills have been saved yet. Summary totals, comparison and charts below are clearly labelled sample data."}
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <article className="panel-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <SectionEyebrow>{hasActualMonthlyComparison ? "Verified bill data" : "Sample data"}</SectionEyebrow>
                  <h3 className="mt-1 text-base font-bold text-slate-900">Monthly consumption</h3>
                </div>
                {!hasActualMonthlyComparison && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">DEMO</span>}
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hasActualMonthlyComparison ? billAnalysis.monthly : DEMO_ANALYSIS_MONTHS} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="#e8eee9" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="period" tick={{ fill: "#829087", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#829087", fontSize: 10 }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #e4ece5", fontSize: 12 }}
                      formatter={(value) => [`${number.format(value)} kWh`, hasActualMonthlyComparison ? "Verified consumption" : "Sample consumption"]}
                    />
                    <Legend wrapperStyle={{ fontSize: 10, paddingTop: 4 }} />
                    <Bar dataKey="units" name={hasActualMonthlyComparison ? "Verified consumption" : "Sample consumption"} fill="#0f6847" radius={[5, 5, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[10px] leading-4 text-slate-400">
                {hasActualMonthlyComparison
                  ? `Actual saved bill readings grouped by month.${undatedBillCount ? ` ${undatedBillCount} bill${undatedBillCount === 1 ? " is" : "s are"} omitted because its period has no month and year.` : ""}`
                  : "Illustrative monthly values; not actual readings or a consumption forecast."}
              </p>
            </article>

            <article className="panel-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <SectionEyebrow>{hasActualMonthlyComparison ? "Verified bill data" : "Sample data"}</SectionEyebrow>
                  <h3 className="mt-1 text-base font-bold text-slate-900">Yearly consumption</h3>
                </div>
                {!hasActualMonthlyComparison && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">DEMO</span>}
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={yearlyChartData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="#e8eee9" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="period" tick={{ fill: "#829087", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#829087", fontSize: 10 }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #e4ece5", fontSize: 12 }}
                      formatter={(value) => [`${number.format(value)} kWh`, hasActualMonthlyComparison ? "Verified consumption" : "Sample consumption"]}
                    />
                    <Legend wrapperStyle={{ fontSize: 10, paddingTop: 4 }} />
                    <Bar dataKey="units" name={hasActualMonthlyComparison ? "Verified consumption" : "Sample consumption"} fill="#18885c" radius={[5, 5, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[10px] leading-4 text-slate-400">
                {hasActualMonthlyComparison
                  ? "Actual bill usage summed by year for periods with a readable month and year."
                  : "Illustrative yearly values; not actual readings or a consumption forecast."}
              </p>
            </article>
          </div>

        </section>

        <section id="wastage" className="mt-5 scroll-mt-24 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <SectionEyebrow>Rule-based estimate</SectionEyebrow>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Possible after-hours wastage</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
                Estimate loads that may remain on after closing from your shop hours and entered wattage. This is not sensor-measured wastage.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold ${wastageProfileIsDemo ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
              {wastageProfileIsDemo ? "DEMO ASSUMPTIONS" : "YOUR SAVED INPUTS"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Estimated electricity wastage">
            <MetricCard
              icon={<Clock3 className="h-5 w-5" />}
              label="Daily potential wastage"
              value={`${number.format(wastageDailyKwh)} kWh`}
              detail={`About ${currency.format(dailyWastageCost)} per day`}
              tint="blue"
            />
            <MetricCard
              icon={<Bolt className="h-5 w-5" />}
              label="Monthly potential wastage"
              value={`${number.format(wastageMonthlyKwh)} kWh`}
              detail="30-day estimate from entered loads"
              tint="amber"
            />
            <MetricCard
              icon={wastagePercentage >= 10 ? <ArrowUpRight className="h-5 w-5" /> : <Gauge className="h-5 w-5" />}
              label="Estimated wastage share"
              value={`${number.format(wastagePercentage)}%`}
              detail={`Compared with ${number.format(wastageBaseline)} kWh/month`}
              tint={wastagePercentage >= 10 ? "amber" : "green"}
            />
            <MetricCard
              icon={<Lightbulb className="h-5 w-5" />}
              label="Potential monthly savings"
              value={currency.format(monthlyWastageCost)}
              detail={`At ₹${wastageTariff.toFixed(2)}/kWh · not guaranteed`}
              tint="violet"
            />
          </div>

          <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-xs leading-5 ${wastagePercentage >= 10 ? "border-amber-200 bg-amber-50 text-amber-950" : "border-emerald-200 bg-emerald-50 text-emerald-950"}`}>
            <span className="mt-0.5">{wastagePercentage >= 10 ? <Wind className="h-4 w-4" /> : <Check className="h-4 w-4" />}</span>
            <div>
              <p className="font-semibold">{wastagePercentage >= 10 ? "High estimated after-hours use" : "No high after-hours use flagged by this rule"}</p>
              <p className="mt-0.5">
                Rule of thumb: flag estimates at or above 10% of the monthly bill baseline. Baseline: {wastageBaselineIsDemo
                  ? `demo reference (${number.format(wastageBaseline)} kWh/month)`
                  : billAnalysis.monthly.length
                    ? `average of ${billAnalysis.monthly.length} dated bill month${billAnalysis.monthly.length === 1 ? "" : "s"}`
                    : `latest saved bill (${latestBill.period}; duration may vary)`}.
                {wastageInputExceedsClosedHours && " One or more entered run-times exceed shop closed hours; correct the inputs before relying on this estimate."}
                {wastagePercentage > 100 && " The estimate exceeds the bill baseline; check entered watts and after-close hours."}
              </p>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <article className="panel-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <SectionEyebrow>Daily &amp; monthly report</SectionEyebrow>
                  <h3 className="mt-1 text-base font-bold text-slate-900">Estimated loads after closing</h3>
                </div>
                <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] font-semibold text-slate-500">{number.format(closedHours)} closed hours/day</span>
              </div>
              <div className="space-y-3">
                {wastageDailyBreakdown.map((load) => (
                  <div key={load.key} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">{load.icon}</span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-700">{load.label}</p>
                        <p className="text-[10px] text-slate-400">{number.format(load.watts)} W × {number.format(load.hours)} h after close</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold text-slate-700">{number.format(load.dailyKwh)} kWh/day</p>
                      <p className="text-[10px] text-slate-400">{number.format(load.monthlyKwh)} kWh/month</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-medium text-slate-500">Daily estimated cost</p>
                  <p className="mt-1 text-base font-bold text-slate-800">{currency.format(dailyWastageCost)}</p>
                </div>
                <div className="rounded-lg bg-amber-50 p-3">
                  <p className="text-[10px] font-medium text-amber-800">Potential monthly savings</p>
                  <p className="mt-1 text-base font-bold text-amber-950">{currency.format(monthlyWastageCost)}</p>
                </div>
              </div>
              <p className="mt-3 text-[10px] leading-4 text-slate-400">
                Calculation: watts × after-close hours ÷ 1,000 = daily kWh; multiplied by 30 for monthly use. Cost uses {latestBill?.tariff !== null && latestBill?.tariff !== undefined ? "the latest saved bill tariff" : "the calculator tariff"} and excludes other charges.
              </p>
            </article>

            <article className="panel-card p-5 sm:p-6">
              <div className="mb-4">
                <SectionEyebrow>Inputs &amp; assumptions</SectionEyebrow>
                <h3 className="mt-1 text-base font-bold text-slate-900">Shop operating hours and loads</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">Enter combined rated watts and estimated hours each load may remain on after closing.</p>
              </div>
              <form onSubmit={saveWastageProfile} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    <span className="form-label">Shop opens</span>
                    <input required type="time" value={wastageProfile.opening_time} onChange={(event) => { setWastageProfile({ ...wastageProfile, opening_time: event.target.value }); setWastageError(""); setWastageMessage(""); }} className="form-input w-full" />
                  </label>
                  <label>
                    <span className="form-label">Shop closes</span>
                    <input required type="time" value={wastageProfile.closing_time} onChange={(event) => { setWastageProfile({ ...wastageProfile, closing_time: event.target.value }); setWastageError(""); setWastageMessage(""); }} className="form-input w-full" />
                  </label>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_0.8fr_0.85fr] items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <span>Possible source</span><span>Watts</span><span>Hours after close</span>
                </div>
                <div className="space-y-2.5">
                  {WASTAGE_CATEGORIES.map((category) => (
                    <div key={category.key} className="grid grid-cols-[minmax(0,1fr)_0.8fr_0.85fr] items-center gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-700">
                        <span className="shrink-0 text-emerald-700">{category.icon}</span>
                        <span className="truncate">{category.label}</span>
                      </span>
                      <input
                        aria-label={`${category.label} watts left on`}
                        required
                        type="number"
                        min="0"
                        max="50000"
                        step="any"
                        value={wastageProfile.loads[category.key].watts}
                        onChange={(event) => updateAfterHoursLoad(category.key, "watts", event.target.value)}
                        className="form-input min-w-0 w-full px-2"
                      />
                      <input
                        aria-label={`${category.label} hours after close`}
                        required
                        type="number"
                        min="0"
                        max={closedHours}
                        step="0.25"
                        value={wastageProfile.loads[category.key].hours_after_close}
                        onChange={(event) => updateAfterHoursLoad(category.key, "hours_after_close", event.target.value)}
                        className="form-input min-w-0 w-full px-2"
                      />
                    </div>
                  ))}
                </div>
                {wastageInputExceedsClosedHours && (
                  <p role="alert" className="text-xs text-amber-800">After-close hours must not exceed the shop’s {number.format(closedHours)} closed hours.</p>
                )}
                {wastageError && <p role="alert" className="text-xs text-rose-700">{wastageError}</p>}
                {wastageMessage && <p role="status" className="text-xs text-emerald-700">{wastageMessage}</p>}
                <button disabled={wastageSaving} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60">
                  {wastageSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save wastage assumptions
                </button>
              </form>
            </article>
          </div>

          <article className="panel-card p-5 sm:p-6">
            <div className="mb-4">
              <SectionEyebrow>Practical next steps</SectionEyebrow>
              <h3 className="mt-1 text-base font-bold text-slate-900">Reduce possible after-hours use</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {wastageSuggestions.length ? wastageSuggestions.map((suggestion) => (
                <p key={suggestion.key} className="flex gap-2.5 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{suggestion.text}
                </p>
              )) : (
                <p className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">No after-hours load is entered. Confirm which devices should be shut down at closing, then update the assumptions above.</p>
              )}
            </div>
            <p className="mt-4 text-[10px] leading-4 text-slate-400">
              {wastageProfileIsDemo
                ? "Demo assumptions are editable examples; save your own operating hours and load estimates to replace them."
                : "These suggestions are based on your entered loads and hours. No device status is monitored."}
              {" "}Estimated wastage and savings are rule-based, not measured or guaranteed.
            </p>
          </article>
        </section>

        <section id="solar" className="mt-5 scroll-mt-24 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <SectionEyebrow>Planning estimate · not a quote</SectionEyebrow>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Solar &amp; battery recommendation</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
                Compare an illustrative rooftop solar system with and without battery backup using your consumption, roof, tariff, and backup needs.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold ${solarProfileIsSaved ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              {solarProfileIsSaved ? "YOUR SAVED INPUTS" : "EDITABLE ESTIMATES"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Estimated solar outcomes">
            <MetricCard
              icon={<Sun className="h-5 w-5" />}
              label="Suggested solar capacity"
              value={`${number.format(solarCapacity)} kW`}
              detail={solarRoofLimited ? `Roof limit: ${number.format(solarRoofCapacity)} kW` : `${number.format(solarMonthlyConsumption)} kWh/month input`}
              tint="green"
            />
            <MetricCard
              icon={<Bolt className="h-5 w-5" />}
              label="Solar installation estimate"
              value={currency.format(solarInstallationCost)}
              detail={`${number.format(solarCapacity)} kW × configured cost/kW`}
              tint="blue"
            />
            <MetricCard
              icon={<ArrowDownRight className="h-5 w-5" />}
              label="Potential bill savings"
              value={currency.format(solarMonthlySavings)}
              detail={`${currency.format(solarYearlySavings)} per year · estimate`}
              tint="amber"
            />
            <MetricCard
              icon={<Cloud className="h-5 w-5" />}
              label="Potential emissions offset"
              value={`${number.format(solarCarbonReduction)} kg CO₂/year`}
              detail="Based on estimated solar used and configured grid factor"
              tint="violet"
            />
          </div>

          {solarRoofLimited && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
              The entered roof area limits the suggested capacity to {number.format(solarRoofCapacity)} kW, below the {number.format(solarTargetCapacity)} kW needed to match the entered monthly consumption under these assumptions.
            </div>
          )}

          <div className="grid gap-5">
            <article className="panel-card p-5 sm:p-6">
              <div className="mb-4">
                <SectionEyebrow>Business inputs</SectionEyebrow>
                <h3 className="mt-1 text-base font-bold text-slate-900">Consumption, roof &amp; backup</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Consumption source: {solarConsumptionSourceLabel}. Shop operating hours are about {number.format(solarOperatingHours)} hours/day from your wastage settings.
                </p>
              </div>
              <form onSubmit={saveSolarProfile} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>
                    <span className="form-label">Monthly consumption (kWh)</span>
                    <input required type="number" min="0.1" max="1000000" step="any" value={solarProfile.monthly_consumption} onChange={(event) => updateSolarInput("monthly_consumption", event.target.value)} className="form-input w-full" />
                  </label>
                  <label>
                    <span className="form-label">Available rooftop area (m²)</span>
                    <input required type="number" min="0.1" max="1000000" step="any" value={solarProfile.rooftop_area} onChange={(event) => updateSolarInput("rooftop_area", event.target.value)} className="form-input w-full" />
                  </label>
                  <label>
                    <span className="form-label">Electricity tariff (₹/kWh)</span>
                    <input required type="number" min="0" max="100000" step="any" value={solarProfile.tariff} onChange={(event) => updateSolarInput("tariff", event.target.value)} className="form-input w-full" />
                  </label>
                  <label>
                    <span className="form-label">Backup required (hours)</span>
                    <input required type="number" min="0" max="24" step="any" value={solarProfile.backup_hours} onChange={(event) => updateSolarInput("backup_hours", event.target.value)} className="form-input w-full" />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="form-label">Essential load to back up (kW)</span>
                    <input required type="number" min="0" max="100000" step="any" value={solarProfile.critical_load_kw} onChange={(event) => updateSolarInput("critical_load_kw", event.target.value)} className="form-input w-full" />
                    <span className="mt-1 block text-[10px] leading-4 text-slate-400">Required when backup hours are above zero. Battery capacity estimate = hours × kW.</span>
                  </label>
                </div>
                <details className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-700">Editable demo cost &amp; performance assumptions</summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label>
                      <span className="form-label">Solar cost (₹/kW)</span>
                      <input required type="number" min="0" max="100000000" step="any" value={solarProfile.solar_cost_per_kw} onChange={(event) => updateSolarInput("solar_cost_per_kw", event.target.value)} className="form-input w-full" />
                    </label>
                    <label>
                      <span className="form-label">Battery cost (₹/kWh)</span>
                      <input required type="number" min="0" max="100000000" step="any" value={solarProfile.battery_cost_per_kwh} onChange={(event) => updateSolarInput("battery_cost_per_kwh", event.target.value)} className="form-input w-full" />
                    </label>
                    <label>
                      <span className="form-label">Solar yield (kWh/kW/month)</span>
                      <input required type="number" min="0.1" max="10000" step="any" value={solarProfile.solar_yield_per_kw_month} onChange={(event) => updateSolarInput("solar_yield_per_kw_month", event.target.value)} className="form-input w-full" />
                    </label>
                    <label>
                      <span className="form-label">Roof area per kW (m²)</span>
                      <input required type="number" min="0.1" max="1000" step="any" value={solarProfile.area_per_kw} onChange={(event) => updateSolarInput("area_per_kw", event.target.value)} className="form-input w-full" />
                    </label>
                    <label>
                      <span className="form-label">Grid emissions factor (kg CO₂/kWh)</span>
                      <input required type="number" min="0" max="100" step="any" value={solarProfile.grid_emissions_factor} onChange={(event) => updateSolarInput("grid_emissions_factor", event.target.value)} className="form-input w-full" />
                    </label>
                    <label>
                      <span className="form-label">System life for ROI (years)</span>
                      <input required type="number" min="1" max="50" step="1" value={solarProfile.system_lifetime_years} onChange={(event) => updateSolarInput("system_lifetime_years", event.target.value)} className="form-input w-full" />
                    </label>
                  </div>
                </details>
                <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-[10px] leading-4 text-slate-500">
                  Estimates assume configured monthly yield, that generated energy offsets your use up to the entered consumption, and a simple installed cost per kW. Battery sizing is nominal energy only and excludes reserve, inverter sizing, and charging losses. Other exclusions include shading, orientation, degradation, financing, subsidies, maintenance, taxes, fixed charges and local installer pricing. Emissions offset is not a guaranteed reduction.
                </div>
                {solarError && <p role="alert" className="text-xs text-rose-700">{solarError}</p>}
                {solarMessage && <p role="status" className="text-xs text-emerald-700">{solarMessage}</p>}
                <button disabled={solarSaving} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60">
                  {solarSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save solar assumptions
                </button>
              </form>
            </article>
          </div>
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <article className="panel-card p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <SectionEyebrow>{breakdownUsesDemoData ? "Sample dashboard data" : "Appliance estimates"}</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Usage by appliance</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {breakdownUsesDemoData
                    ? "Illustrative monthly breakdown · clearly labelled demo values."
                    : "Monthly estimates calculated from your saved appliance details."}
                </p>
              </div>
              {breakdownUsesDemoData && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1.5 text-[10px] font-semibold text-amber-800">DEMO</span>
              )}
            </div>
            {breakdownHasUsage ? (
              <div className="grid items-center gap-4 sm:grid-cols-[180px_1fr]">
                <div className="h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={applianceBreakdown} dataKey="units" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={3} stroke="none">
                        {applianceBreakdown.map((item, index) => (
                          <Cell key={`${item.name}-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: 12, border: "1px solid #e4ece5", fontSize: 12 }}
                        formatter={(value) => [`${number.format(value)} kWh`, "Monthly estimate"]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-3">
                  {applianceBreakdown.map((item, index) => {
                    const share = (item.units / breakdownTotal) * 100;
                    return (
                      <div key={`${item.name}-${index}`}>
                        <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                          <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="shrink-0 text-slate-500">{number.format(item.units)} kWh · {number.format(share)}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                        </div>
                      </div>
                    );
                  })}
                  <div className="border-t border-slate-100 pt-2 text-xs font-semibold text-slate-700">
                    Total: {number.format(breakdownTotal)} kWh / month
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-state flex min-h-44 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 text-center">
                <p className="max-w-sm text-xs leading-5 text-slate-500">Your saved appliances have no daily operating hours yet, so there is no estimated usage to break down. Add hours in the calculator.</p>
              </div>
            )}
            <p className="mt-3 text-[10px] leading-4 text-slate-400">
              {breakdownUsesDemoData
                ? "Example categories and values are for demonstration only; they are not measured business usage."
                : "Calculated from wattage × quantity × hours/day × 30; estimates are separate from bill readings."}
            </p>
          </article>

          <article id="predictions" className="panel-card scroll-mt-24 p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <SectionEyebrow>{forecastUsesDemoData ? "Illustrative demo forecast" : "Forecast from saved bills"}</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Next-month energy estimate</h2>
              </div>
              <span className={`rounded-full px-2.5 py-1.5 text-[10px] font-semibold ${forecastUsesDemoData ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                {forecastUsesDemoData ? "DEMO DATA" : "SAVED BILL DATA"}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricCard
                icon={<Bolt className="h-5 w-5" />}
                label={`${forecast.period} predicted consumption`}
                value={`${number.format(forecast.units)} kWh`}
                detail={`${forecastDirection === "about the same" ? "About the same" : forecastDirection === "increase" ? "Likely increase" : "Likely decrease"} vs latest period${forecastChange === null ? "" : ` · ${forecastChange > 0 ? "+" : ""}${number.format(forecastChange)}%`}`}
                tint={forecastDirection === "increase" ? "amber" : "green"}
              />
              <MetricCard
                icon={<FileImage className="h-5 w-5" />}
                label="Estimated electricity bill"
                value={currency.format(forecastAmount)}
                detail={`At ${exactCurrency.format(forecastRate)}/kWh · estimate`}
                tint="blue"
              />
            </div>
            {forecastIsHigh && (
              <div role="status" className="mt-3 flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-950">
                <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0" />
                <p><span className="font-semibold">High-consumption warning:</span> this estimate is at least {number.format((FORECAST_HIGH_USE_MULTIPLIER - 1) * 100)}% above the average of the latest three {forecastUsesDemoData ? "demo" : "bill"} months. Check billing periods and recent operating or equipment changes.</p>
              </div>
            )}
            {forecastUsesDemoData && (
              <p className="mt-3 rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 text-[10px] leading-4 text-amber-900">
                {bills.length
                  ? `Only ${billAnalysis.monthly.length} distinct dated month${billAnalysis.monthly.length === 1 ? " is" : "s are"} saved. At least ${FORECAST_MIN_HISTORY_MONTHS} are needed; this chart uses demo data and excludes your saved bill readings.`
                  : `No bill history is saved yet. This forecast uses illustrative sample months and is not your business's prediction.`}
              </p>
            )}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">Recent usage and next-month estimate</h3>
                <span className="text-[9px] font-medium text-slate-400">{forecastUsesDemoData ? "Sample kWh" : "Saved kWh"}</span>
              </div>
              <div className="h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={forecastChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                    <CartesianGrid stroke="#e8eee9" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="period" tick={{ fill: "#829087", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#829087", fontSize: 10 }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #e4ece5", fontSize: 11 }}
                      formatter={(value, name) => [`${number.format(value)} kWh`, name]}
                    />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Line type="monotone" dataKey="actual" name={forecastUsesDemoData ? "Demo history" : "Saved bill history"} stroke="#16834d" strokeWidth={2.5} dot={{ r: 3, fill: "#16834d" }} connectNulls />
                    <Line type="monotone" dataKey="forecast" name="Forecast estimate" stroke="#d08a19" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 4, fill: "#d08a19" }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-[10px] leading-4 text-slate-400">
                {forecastUsesDemoData
                  ? "Illustrative sample history and forecast; not a reading or a guarantee."
                  : "Simple linear trend over up to the six latest distinct dated billing months; requires at least three."}
                {" "}The bill estimate uses the {forecastRateSource} and may differ from your eventual bill, tariffs, and other charges.
              </p>
            </div>
            <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3">
              <h3 className="text-xs font-bold text-slate-800">Ways to manage next month’s costs</h3>
              <ul className="mt-2 space-y-2 text-[11px] leading-5 text-slate-600">
                {forecastDirection === "increase" ? (
                  <li className="flex gap-2"><ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />Compare recent operating hours and cooling or refrigeration use; investigate changes before the next billing period.</li>
                ) : (
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Keep logging verified bills and maintain efficient schedules; this estimate does not guarantee that the current trend will continue.</li>
                )}
                {appliances.length > 0 ? (
                  <li className="flex gap-2"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Review run-times for saved appliances, especially equipment with long daily operating hours; reduce hours only where business needs allow.</li>
                ) : (
                  <li className="flex gap-2"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Add appliance wattage and operating hours in the calculator to identify controllable usage before changing schedules.</li>
                )}
                <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Switch off lights, fans, air conditioning, and non-essential equipment when not needed; compare the next actual bill to check the effect.</li>
              </ul>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="#analysis" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-emerald-200 hover:text-emerald-800">
                View bill analysis <ChevronRight className="h-3 w-3" />
              </a>
              <a href="#bill-upload" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800">
                Add a bill <Upload className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        </section>

        <section className="mt-5">
          <article id="calculator" className="panel-card scroll-mt-24 p-5 sm:p-6">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <SectionEyebrow>Planning estimate</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Appliance calculator</h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Bolt className="h-5 w-5" /></span>
            </div>
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">Estimated monthly use</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{number.format(applianceEstimate)} <span className="text-xs font-medium text-slate-500">kWh</span></p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <label htmlFor="tariff" className="text-[11px] font-medium text-slate-500">Tariff per kWh</label>
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-sm font-semibold text-slate-500">₹</span>
                  <input id="tariff" type="number" min="0" step="0.01" value={tariff} onChange={(event) => updateTariff(event.target.value)} className="w-full border-0 bg-transparent p-0 text-lg font-bold text-slate-900 outline-none focus:ring-0" aria-label="Electricity tariff per kWh" />
                </div>
              </div>
            </div>
            <p className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-xs leading-5 text-emerald-900">
              Estimated appliance cost: <strong>{currency.format(estimatedCost)}</strong> / month. This calculation is an estimate, not an actual bill or meter reading.
            </p>
            <form onSubmit={addAppliance} className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2">
                <span className="form-label">Appliance name</span>
                <input required maxLength={60} value={applianceForm.name} onChange={(e) => setApplianceForm({ ...applianceForm, name: e.target.value })} placeholder="e.g. Air conditioner" className="form-input w-full" />
              </label>
              <label>
                <span className="form-label">Power (watts)</span>
                <input required type="number" min="0.1" max="100000" step="any" value={applianceForm.wattage} onChange={(e) => setApplianceForm({ ...applianceForm, wattage: e.target.value })} placeholder="1200" className="form-input w-full" />
              </label>
              <label>
                <span className="form-label">Quantity</span>
                <input required type="number" min="1" max="500" step="1" value={applianceForm.quantity} onChange={(e) => setApplianceForm({ ...applianceForm, quantity: e.target.value })} className="form-input w-full" />
              </label>
              <label className="col-span-2">
                <span className="form-label">Operating hours per day (each)</span>
                <input required type="number" min="0" max="24" step="0.5" value={applianceForm.hours_per_day} onChange={(e) => setApplianceForm({ ...applianceForm, hours_per_day: e.target.value })} placeholder="8" className="form-input w-full" />
              </label>
              {applianceError && <p role="alert" className="col-span-2 text-xs text-rose-700">{applianceError}</p>}
              <button disabled={applianceSaving} className="col-span-2 mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60">
                {applianceSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add appliance
              </button>
            </form>
            {appliances.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>Added appliances</span><span>Estimated use</span>
                </div>
                <div className="space-y-2">
                  {appliances.map((appliance) => {
                    const kwh = (appliance.wattage * appliance.quantity * appliance.hours_per_day * 30) / 1000;
                    return (
                      <div key={appliance.id} className="flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <span className="font-medium text-slate-700">{appliance.name}</span>
                          <span className="ml-1.5 text-xs text-slate-400">{appliance.quantity} × {number.format(appliance.wattage)} W</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-semibold text-slate-600">{number.format(kwh)} kWh</span>
                          <button aria-label={`Remove ${appliance.name}`} disabled={removingId === appliance.id} onClick={() => removeAppliance(appliance.id)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50">
                            {removingId === appliance.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </article>
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
          <article id="bill-upload" className="panel-card scroll-mt-24 p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <SectionEyebrow>OCR + manual entry</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Add an electricity bill</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">Scan a PDF, JPG or PNG, then review every extracted value before saving.</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><FileImage className="h-5 w-5" /></span>
            </div>
            <input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only" onChange={(event) => scanImage(event.target.files?.[0])} />
            <button onClick={() => fileInput.current?.click()} disabled={scanBusy} className="upload-dropzone flex w-full items-center gap-3 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-3.5 text-left transition hover:border-emerald-500 hover:bg-emerald-50 disabled:opacity-60">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-sm">
                {scanBusy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-800">{scanBusy ? "Reading bill…" : "Choose bill file"}</span>
                <span className="mt-0.5 block text-xs text-slate-500">PDF, JPG or PNG · up to 8 MB</span>
              </span>
              {!scanBusy && <ChevronRight className="h-4 w-4 text-emerald-700" />}
            </button>
            {(scanMessage || scanError) && (
              <div role={scanError ? "alert" : "status"} className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs leading-5 ${scanError ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>
                {scanError ? <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                <span>{scanError || scanMessage}</span>
              </div>
            )}
            <form onSubmit={saveBill} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="form-label">Units consumed (kWh)</span>
                  <input required type="number" min="0.001" step="any" value={billForm.units} onChange={(e) => updateBillField("units", e.target.value)} placeholder="e.g. 245" className="form-input w-full" />
                </label>
                <label>
                  <span className="form-label">Bill amount (₹)</span>
                  <input required type="number" min="0" step="0.01" value={billForm.amount} onChange={(e) => updateBillField("amount", e.target.value)} placeholder="e.g. 1820" className="form-input w-full" />
                </label>
              </div>
              <label className="block">
                <span className="form-label">Billing period</span>
                <input required maxLength={80} value={billForm.period} onChange={(e) => updateBillField("period", e.target.value)} placeholder="e.g. May 2026 or 01/05–31/05/2026" className="form-input w-full" />
              </label>
              <label className="block">
                <span className="form-label">Tariff rate (₹/kWh, optional)</span>
                <input type="number" min="0" step="0.0001" value={billForm.tariff} onChange={(e) => updateBillField("tariff", e.target.value)} placeholder="e.g. 8.50" className="form-input w-full" />
              </label>
              <button disabled={billSaving} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60">
                {billSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Save verified bill
              </button>
            </form>
          </article>

          <article id="recommendations" className="panel-card scroll-mt-24 p-5 sm:p-6">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <SectionEyebrow>Practical, data-aware actions</SectionEyebrow>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Smart energy recommendations</h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Sparkles className="h-5 w-5" /></span>
            </div>
            <div className="space-y-3">
              {recommendations.map((item, index) => (
                <div key={`${item.title}-${index}`} className="flex gap-3 rounded-xl border border-slate-100 bg-white p-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    {index === 0 ? <Bolt className="h-4 w-4" /> : index === 1 ? <Lightbulb className="h-4 w-4" /> : <Leaf className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="text-sm font-semibold text-slate-800">{item.title}</h3>
                      <span className="rounded bg-slate-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400">{item.tag}</span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[10px] leading-4 text-slate-400">Advice is based on saved bills, appliance details, and your manually selected season. Savings are not guaranteed or estimated.</p>
          </article>
        </section>

        <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-slate-200 py-5 text-[11px] text-slate-400 sm:flex-row">
          <span>WattWise SME · Season-aware energy intelligence for small businesses</span>
          <span>Bill readings are actual user-entered records; appliance use is a separate estimate.</span>
        </footer>
      </main>
    </div>
  );
}

function MetricCard({ icon, label, value, detail, tint }) {
  const tones = {
    green: "bg-emerald-50 text-emerald-700",
    blue: "bg-slate-100 text-slate-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-[#e7f3eb] text-[#226b49]",
  };
  return (
    <article className="metric-card panel-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold leading-4 text-slate-500">{label}</p>
          <p className="mt-2 break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{value}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tint] || tones.green}`}>{icon}</span>
      </div>
      <p className="metric-card-detail mt-2 text-[10px] leading-4 text-slate-500">{detail}</p>
    </article>
  );
}

function SectionEyebrow({ children }) {
  return <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-800">{children}</p>;
}

function EmptyHint({ icon, text }) {
  return (
    <div className="empty-state flex min-h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 [&>svg]:h-6 [&>svg]:w-6">{icon}</span>
      <p className="mt-3 max-w-sm text-xs leading-5 text-slate-600">{text}</p>
    </div>
  );
}

function seasonRecommendation(season) {
  const guidance = {
    Summer: {
      title: "Summer energy check",
      text: "Shade sun-facing windows, keep air conditioning to occupied areas, and use fans where comfortable. Clean cooling filters regularly.",
    },
    Monsoon: {
      title: "Monsoon energy check",
      text: "Use daylight when available, ventilate occupied spaces thoughtfully, and switch off fans or drying equipment when they are not needed.",
    },
    Winter: {
      title: "Winter energy check",
      text: "Use daylight where possible, keep doors closed in heated spaces, and limit heating to occupied areas.",
    },
    Spring: {
      title: "Spring energy check",
      text: "Use natural ventilation when practical, rely on daylight, and avoid running cooling or heating equipment in empty spaces.",
    },
    Autumn: {
      title: "Autumn energy check",
      text: "Make the most of daylight, use ventilation when comfortable, and adjust cooling or heating schedules to occupied hours.",
    },
    Other: {
      title: "Seasonal energy check",
      text: "Review appliance schedules for your current conditions, switch off idle equipment, and use daylight where practical.",
    },
  };
  return guidance[season] || guidance.Other;
}

export default App;
