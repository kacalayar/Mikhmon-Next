import crypto from "crypto";

export type ExpMode = "0" | "rem" | "ntf" | "remc" | "ntfc";
export type LockUser = "Enable" | "Disable";

export interface ProfileScriptInput {
  name: string;
  expMode?: ExpMode;
  validity?: string;
  price?: string;
  sellingPrice?: string;
  lockUser?: LockUser;
}

export interface ParsedProfileScript {
  expMode: ExpMode;
  price: string;
  validity: string;
  sellingPrice: string;
  lockUser: LockUser;
}

/**
 * Build MikroTik RouterOS `on-login` and `/system/scheduler` scripts
 * matching Mikhmon PHP's expired-user auto-remove/notice & sales recording logic.
 */
export function buildProfileScripts(input: ProfileScriptInput): {
  onLogin: string;
  schedulerEvent: string | null;
  schedulerStartTime: string;
  schedulerInterval: string;
} {
  const expMode: ExpMode = input.expMode || "0";
  const validity = (input.validity || "").trim();
  const price = (input.price || "").trim() || "0";
  const sprice = (input.sellingPrice || "").trim() || "0";
  const lockUser: LockUser = input.lockUser === "Enable" ? "Enable" : "Disable";

  const lock =
    lockUser === "Enable"
      ? '; [:local mac $"mac-address"; /ip hotspot user set mac-address=$mac [find where name=$user]]'
      : "";

  const record =
    `; :local mac $"mac-address"; :local time [/system clock get time ]; /system script add name="$date-|-$time-|-$user-|-${price}-|-$address-|-$mac-|-${validity}-|-${input.name}-|-$comment" owner="$month$year" source="$date" comment="mikhmon"`;

  const baseOnLogin =
    `:put (",${expMode},${price},${validity},${sprice},,${lockUser},"); {:local comment [ /ip hotspot user get [/ip hotspot user find where name="$user"] comment]; :if (([:pic $comment 3] != "/" or [:pic $comment 6] != "/") and ([:pic $comment 4] != "-" or [:pic $comment 7] != "-")) do={ :local date [ /system clock get date ];:local year [ :pick $date 7 11 ];:local month [ :pick $date 0 3 ];:if ([:pic $date 4] = "-") do={ :set year [:pic $date 0 4]; :local marr ( "jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec" ); :set month ($marr->([:tonum [:pic $date 5 7]] - 1)); }; /sys sch add name="$user" disable=no start-date=$date interval="${validity}"; :delay 5s; :local exp [ /sys sch get [ /sys sch find where name="$user" ] next-run]; :local getxp [len $exp]; :if ($getxp = 15) do={ :local d [:pic $exp 0 6]; :local t [:pic $exp 7 16]; :local s ("/"); :local exp ("$d$s$year $t"); /ip hotspot user set comment="$exp" [find where name="$user"];}; :if ($getxp = 8) do={ /ip hotspot user set comment="$date $exp" [find where name="$user"];}; :if ($getxp > 15) do={ /ip hotspot user set comment="$exp" [find where name="$user"];};:delay 5s; /sys sch remove [find where name="$user"]`;

  let onLogin = "";
  let mode = "";

  if (expMode === "rem") {
    onLogin = `${baseOnLogin}${lock}}}`;
    mode = "remove";
  } else if (expMode === "ntf") {
    onLogin = `${baseOnLogin}${lock}}}`;
    mode = "set limit-uptime=1s";
  } else if (expMode === "remc") {
    onLogin = `${baseOnLogin}${record}${lock}}}`;
    mode = "remove";
  } else if (expMode === "ntfc") {
    onLogin = `${baseOnLogin}${record}${lock}}}`;
    mode = "set limit-uptime=1s";
  } else if (expMode === "0" && (price !== "0" || lockUser === "Enable")) {
    onLogin = `:put (",0,${price},,,noexp,${lockUser},")${lock}`;
  }

  const schedulerEvent =
    expMode !== "0"
      ? `:local dateint do={:if ([:pic $d 4] = "-") do={:return [:tonum ([:pic $d 0 4] . [:pic $d 5 7] . [:pic $d 8 10])];};:local montharray ( "jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec" );:local days [ :pick $d 4 6 ];:local month [ :pick $d 0 3 ];:local year [ :pick $d 7 11 ];:local monthint ([ :find $montharray $month]);:local month ($monthint + 1);:if ( [len $month] = 1) do={:local zero ("0");:return [:tonum ("$year$zero$month$days")];} else={:return [:tonum ("$year$month$days")];}}; :local timeint do={ :local hours [ :pick $t 0 2 ]; :local minutes [ :pick $t 3 5 ]; :return ($hours * 60 + $minutes) ; }; :local date [ /system clock get date ]; :local time [ /system clock get time ]; :local today [$dateint d=$date] ; :local curtime [$timeint t=$time] ; :foreach i in [ /ip hotspot user find where profile="${input.name}" ] do={ :local comment [ /ip hotspot user get $i comment]; :local name [ /ip hotspot user get $i name]; :local isv6 ([:pic $comment 3] = "/" and [:pic $comment 6] = "/"); :local isv7 ([:pic $comment 4] = "-" and [:pic $comment 7] = "-"); :if ($isv6 or $isv7) do={:local gettime [:pic $comment 12 20]; :if ($isv7) do={:set gettime [:pic $comment 11 19];}; :local expd [$dateint d=$comment] ; :local expt [$timeint t=$gettime] ; :if (($expd < $today) or ($expd = $today and $expt <= $curtime)) do={ [ /ip hotspot user ${mode} $i ]; [ /ip hotspot active remove [find where user=$name] ];}}}`
      : null;

  const pad = (n: number) => String(n).padStart(2, "0");
  const schedulerStartTime = `0${crypto.randomInt(1, 6)}:${pad(crypto.randomInt(10, 60))}:${pad(crypto.randomInt(10, 60))}`;
  const schedulerInterval = `00:02:${pad(crypto.randomInt(10, 60))}`;

  return {
    onLogin,
    schedulerEvent,
    schedulerStartTime,
    schedulerInterval,
  };
}

/**
 * Parse Mikhmon metadata from a profile's `on-login` script.
 */
export function parseProfileOnLogin(onLogin?: string): ParsedProfileScript {
  const defaults: ParsedProfileScript = {
    expMode: "0",
    price: "",
    validity: "",
    sellingPrice: "",
    lockUser: "Disable",
  };
  if (!onLogin) return defaults;

  const parts = onLogin.split(",");
  const rawMode = parts[1];
  const expMode: ExpMode =
    rawMode === "rem" ||
    rawMode === "ntf" ||
    rawMode === "remc" ||
    rawMode === "ntfc"
      ? rawMode
      : "0";

  return {
    expMode,
    price: parts[2] && parts[2] !== "0" ? parts[2] : "",
    validity: parts[3] || "",
    sellingPrice: parts[4] && parts[4] !== "0" ? parts[4] : "",
    lockUser: parts[6] === "Enable" ? "Enable" : "Disable",
  };
}

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

function parseMikrotikDateTime(
  dateStr: string,
  timeStr: string = "00:00:00",
): number | null {
  const trimmed = dateStr.trim().toLowerCase();
  let year: number;
  let monthIdx: number;
  let day: number;

  const v6Match = trimmed.match(/^([a-z]{3})\/(\d{2})\/(\d{4})$/);
  const v7Match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (v6Match) {
    monthIdx = MONTHS.indexOf(v6Match[1]);
    if (monthIdx === -1) return null;
    day = parseInt(v6Match[2], 10);
    year = parseInt(v6Match[3], 10);
  } else if (v7Match) {
    year = parseInt(v7Match[1], 10);
    monthIdx = parseInt(v7Match[2], 10) - 1;
    day = parseInt(v7Match[3], 10);
    if (monthIdx < 0 || monthIdx > 11) return null;
  } else {
    return null;
  }

  const tm = timeStr.trim().match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  const hh = tm ? parseInt(tm[1], 10) : 0;
  const mm = tm ? parseInt(tm[2], 10) : 0;
  const ss = tm && tm[3] ? parseInt(tm[3], 10) : 0;
  return Date.UTC(year, monthIdx, day, hh, mm, ss);
}

/**
 * Check if a Mikhmon-style user comment ("mmm/dd/yyyy hh:mm:ss" or "yyyy-mm-dd hh:mm:ss")
 * is expired relative to the router's current clock date and time.
 */
export function isMikhmonCommentExpired(
  comment: string | undefined,
  clockDate: string,
  clockTime: string,
): boolean {
  if (!comment || comment.length < 19) return false;
  const isV6 = comment[3] === "/" && comment[6] === "/";
  const isV7 = comment[4] === "-" && comment[7] === "-";
  if (!isV6 && !isV7) return false;

  const datePart = isV6 ? comment.slice(0, 11) : comment.slice(0, 10);
  const timePart = isV6 ? comment.slice(12, 20) : comment.slice(11, 19);
  const expTs = parseMikrotikDateTime(datePart, timePart);
  const nowTs = parseMikrotikDateTime(clockDate, clockTime);
  if (expTs === null || nowTs === null) return false;
  return expTs <= nowTs;
}

/**
 * Compute today's and current month's sales income from Mikhmon `/system/script` records.
 */
export function computeIncomeSummary(
  scripts: { name?: string }[],
  clockDate: string,
): {
  today: number;
  todayCount: number;
  month: number;
  monthCount: number;
} {
  const normalizedDate = clockDate.trim().toLowerCase();
  let today = 0;
  let todayCount = 0;
  let month = 0;
  let monthCount = 0;

  for (const s of scripts) {
    const parts = (s.name || "").split("-|-");
    const price = parseFloat(parts[3] || "0") || 0;
    const recordDate = (parts[0] || "").trim().toLowerCase();
    month += price;
    monthCount++;
    if (normalizedDate && recordDate === normalizedDate) {
      today += price;
      todayCount++;
    }
  }

  return { today, todayCount, month, monthCount };
}

export function formatUsersAsScript(
  users: {
    name: string;
    password?: string;
    profile: string;
    server?: string;
    comment?: string;
    "limit-uptime"?: string;
    "limit-bytes-total"?: string;
  }[],
): string {
  const lines = ["/ip hotspot user"];
  for (const u of users) {
    const attrs = [
      `name="${u.name}"`,
      `password="${u.password || ""}"`,
      `profile="${u.profile}"`,
    ];
    if (u.server && u.server !== "all") attrs.push(`server="${u.server}"`);
    if (u.comment) attrs.push(`comment="${u.comment}"`);
    if (u["limit-uptime"]) attrs.push(`limit-uptime="${u["limit-uptime"]}"`);
    if (u["limit-bytes-total"]) {
      attrs.push(`limit-bytes-total="${u["limit-bytes-total"]}"`);
    }
    lines.push(`add ${attrs.join(" ")}`);
  }
  return lines.join("\n");
}

function csvCell(val: string | undefined): string {
  const raw = val || "";
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function formatUsersAsCsv(
  users: {
    name: string;
    password?: string;
    profile: string;
    "limit-uptime"?: string;
    "limit-bytes-total"?: string;
    comment?: string;
  }[],
): string {
  const rows = [
    ["Username", "Password", "Profile", "Time Limit", "Data Limit", "Comment"],
    ...users.map((u) => [
      csvCell(u.name),
      csvCell(u.password),
      csvCell(u.profile),
      csvCell(u["limit-uptime"]),
      csvCell(u["limit-bytes-total"]),
      csvCell(u.comment),
    ]),
  ];
  return rows.map((r) => r.join(",")).join("\n");
}
