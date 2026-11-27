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
    `:put (",${expMode},${price},${validity},${sprice},,${lockUser},"); {:local comment [ /ip hotspot user get [/ip hotspot user find where name="$user"] comment]; :local ucode [:pic $comment 0 2]; :if ($ucode = "vc" or $ucode = "up" or $comment = "") do={ :local date [ /system clock get date ];:local year [ :pick $date 7 11 ];:local month [ :pick $date 0 3 ]; /sys sch add name="$user" disable=no start-date=$date interval="${validity}"; :delay 5s; :local exp [ /sys sch get [ /sys sch find where name="$user" ] next-run]; :local getxp [len $exp]; :if ($getxp = 15) do={ :local d [:pic $exp 0 6]; :local t [:pic $exp 7 16]; :local s ("/"); :local exp ("$d$s$year $t"); /ip hotspot user set comment="$exp" [find where name="$user"];}; :if ($getxp = 8) do={ /ip hotspot user set comment="$date $exp" [find where name="$user"];}; :if ($getxp > 15) do={ /ip hotspot user set comment="$exp" [find where name="$user"];};:delay 5s; /sys sch remove [find where name="$user"]`;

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
      ? `:local dateint do={:local montharray ( "jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec" );:local days [ :pick $d 4 6 ];:local month [ :pick $d 0 3 ];:local year [ :pick $d 7 11 ];:local monthint ([ :find $montharray $month]);:local month ($monthint + 1);:if ( [len $month] = 1) do={:local zero ("0");:return [:tonum ("$year$zero$month$days")];} else={:return [:tonum ("$year$month$days")];}}; :local timeint do={ :local hours [ :pick $t 0 2 ]; :local minutes [ :pick $t 3 5 ]; :return ($hours * 60 + $minutes) ; }; :local date [ /system clock get date ]; :local time [ /system clock get time ]; :local today [$dateint d=$date] ; :local curtime [$timeint t=$time] ; :foreach i in [ /ip hotspot user find where profile="${input.name}" ] do={ :local comment [ /ip hotspot user get $i comment]; :local name [ /ip hotspot user get $i name]; :local gettime [:pic $comment 12 20]; :if ([:pic $comment 3] = "/" and [:pic $comment 6] = "/") do={:local expd [$dateint d=$comment] ; :local expt [$timeint t=$gettime] ; :if (($expd < $today and $expt < $curtime) or ($expd < $today and $expt > $curtime) or ($expd = $today and $expt < $curtime)) do={ [ /ip hotspot user ${mode} $i ]; [ /ip hotspot active remove [find where user=$name] ];}}}`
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
