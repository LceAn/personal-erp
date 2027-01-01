// Optional optimistic session check. Authorization remains entirely server-side.
// Older native clients need not provide this header.
export function ledgerContext(user){
  return user?.id?encodeURIComponent(JSON.stringify([user.id,!!user.sharedLedger])):'';
}
export function ledgerHeaders(user){
  const expected=ledgerContext(user);
  return expected?{'x-ledger-context':expected}:{};
}

// Schema versions describe the service contract, never the member's role.
// Public and self-hosted builds can have independent product version numbers.
export const LEDGER_CAPABILITIES=Object.freeze({
  ledgerContext:1,receiptRevision:1,recurringMatch:1,renewalMatch:1,
  phoneBilling:1,phonePlanMembers:1,policyDecision:1,receiptBatch:1,
  scheduleLink:1,statementMatch:1,paymentSource:1,tripReceipt:1,tripVisit:1,
});

export function supportsLedger(capabilities,key,revision=1){
  if(!capabilities||!Object.hasOwn(capabilities,key))return false;
  const value=capabilities[key];
  return Number.isSafeInteger(value)&&Number.isSafeInteger(revision)&&revision>0&&value>=revision;
}

// Only guard requests whose linked fields would be ignored or misinterpreted
// by older services. Independent entries must remain usable after a rollback.
export function missingLedgerCapability(capabilities,type,input={}){
  const missing=key=>!supportsLedger(capabilities,'ledgerContext')?'ledgerContext':
    supportsLedger(capabilities,key)?'':key;
  if(type==='import'){
    if(input.action==='undo'||input.rows?.some(r=>r?.existingReceipt||r?.expectedAutoPlan||
        r?.expectedRenewal||r?.expectedMember||r?.expectedTicket||r?.skipAutoMatch||r?.skipRenewalMatch||r?.skipTripMatch))
      return missing('statementMatch');
    return '';
  }
  const bill=type==='log'&&input.renewal?input.renewal:input;
  if(bill.expectedBilling!==undefined){
    const archive=missing(bill.sourceType==='policy'?'policyDecision':'phoneBilling');
    if(archive)return archive;
  }
  if(type==='record'){
    if(input.expectedMembers!==undefined)return missing('phonePlanMembers');
    if(input.expectedPhone!==undefined)return missing('phoneBilling');
    if(input.expectedPolicy!==undefined)return missing('policyDecision');
    if(input.recordType==='tripLogLink'&&input.tripOperation)return missing('tripVisit');
    if(['tripTicket','tripTicketDelete'].includes(input.recordType)&&input.tripOperation)return missing('tripReceipt');
    if(['recurringMatch','renewalMatch','policyDecision','receiptBatch','scheduleLink','paymentSource','tripReceipt'].includes(input.recordType))
      return missing(input.recordType);
  }
  if(type==='log'&&input.tripVisit)return missing('tripVisit');
  if(type==='log'&&input.confirmSeparate)return missing('statementMatch');
  if(bill.expectedMember!==undefined||type==='log'&&input.renewal)return missing('renewalMatch');
  return '';
}
