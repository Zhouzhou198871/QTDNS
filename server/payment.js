"use strict";
class MockPaymentProvider {
  constructor(){this.mode="MOCK";this.charges=new Map();this.refunds=new Set();}
  async charge(order, scenario="success"){
    if(this.charges.has(order.id))return this.charges.get(order.id);
    if(scenario==="payment_failed")throw Object.assign(new Error("PAYMENT_FAILED"),{status:402});
    if(scenario==="insufficient_balance")throw Object.assign(new Error("INSUFFICIENT_BALANCE"),{status:402});
    const receipt={chargeId:"mockcharge_"+order.id,status:"paid",amount:order.amount,currency:order.currency};
    this.charges.set(order.id,receipt);return receipt;
  }
  async refund(order,reason){
    if(this.refunds.has(order.id))return {status:"refunded",replayed:true};
    this.refunds.add(order.id);return {status:"refunded",reason};
  }
}
class RealPaymentProvider {
  constructor(env=process.env){this.mode="REAL";this.configured=false;}
  async charge(){throw Object.assign(new Error("ALIPAY_ADAPTER_NOT_IMPLEMENTED"),{status:503});}
  async refund(){throw Object.assign(new Error("ALIPAY_REFUND_ADAPTER_NOT_CONFIGURED"),{status:503});}
}
function createPaymentProvider(env,mode){
  if(mode==="MOCK")return new MockPaymentProvider();
  return new RealPaymentProvider(env);
}
module.exports={MockPaymentProvider,RealPaymentProvider,createPaymentProvider};
