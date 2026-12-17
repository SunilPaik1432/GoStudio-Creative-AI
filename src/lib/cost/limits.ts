import type {StudioDatabase} from "@/lib/storage/persistence";
import {getServerEnv} from "@/lib/security/env";
import {reservedUsd,sumCommittedSpend} from "./budget";

export function dailySpend(db:StudioDatabase,day=new Date().toISOString().slice(0,10)){
  return {day,usd:(db.priorSpend?.day===day?db.priorSpend.usd:0)+
    sumCommittedSpend(db.spendLedger.filter(entry=>entry.createdAt.startsWith(day)))};
}

export function remainingUsd(db:StudioDatabase){
  const env=getServerEnv();
  const session=Math.min(db.settings.maxSessionSpendUsd,env.GOSTUDIO_MAX_SESSION_SPEND_USD);
  const daily=env.GOSTUDIO_MAX_DAILY_SPEND_USD??env.GOSTUDIO_MAX_SESSION_SPEND_USD;
  return Math.min(session-sumCommittedSpend(db.spendLedger),daily-dailySpend(db).usd)-reservedUsd(db.jobs);
}
