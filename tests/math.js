/* Run after docs/quote.js. No test framework or network needed. */
(() => {
  'use strict';
  const {calculate: quote, parse} = globalThis.MoveMath;
  let count = 0;
  function is(actual, expected, label) {
    count++;
    if (!Object.is(actual, expected)) throw new Error(label + ' expected ' + expected + ', got ' + actual);
  }
  function check(input, expected) {
    const q = quote(input);
    for (const [key,amount] of Object.entries(expected)) is(key in q ? q[key] : q.cap?.[key],amount,key + ' in ' + JSON.stringify(input));
  }

  const sample = {subtotal:'4000',origin:'650',discount:'100',packing:'150'};
  check(sample,{line:60000,binder:55000,fee:6053,deposit:121053,total:476053,balance:355000,
    pickup:177500,delivery:177500,maxBinder:263000,allowed:true});
  check({...sample,method:'check'},{fee:0,deposit:115000,balance:355000,maxBinder:280000,total:470000});
  check({...sample,lineRate:'17.5'},{line:70000,fee:6579,deposit:131579,balance:345000,maxBinder:243500});
  check({...sample,lineRate:'0',cardRate:'0'},{line:0,fee:0,deposit:55000,balance:415000,maxBinder:400000});
  check({...sample,cardRate:'3.25'},{fee:3863,deposit:118863});
  check({subtotal:'1000'},{ready:false,maxBinder:65750,line:15000,maxFee:4250});
  check({subtotal:'1000',origin:'657.50'},{allowed:true,deposit:85000,maxBinder:65750});
  check({subtotal:'1000',origin:'657.51',packing:'8000'},{allowed:false,excess:1,maxBinder:65750});
  check({subtotal:'1000',origin:'657.51',discount:'.01'},{allowed:true,excess:0});
  check({subtotal:'10',origin:'0',lineRate:'50',method:'check'},{allowed:true,maxBinder:0});
  check({subtotal:'10',origin:'0',lineRate:'50',method:'card'},{allowed:false,maxBinder:null});
  check({...sample,lineRate:'100'},{allowed:false,maxBinder:null});
  check({subtotal:'.10',origin:'0',method:'check'},{line:2,pickup:4,delivery:4});
  check({subtotal:'10.01',origin:'0',packing:'1.00'},{balance:951,pickup:476,delivery:475});
  for (const invalid of [{subtotal:'0'},{discount:'651'},{origin:'-50'},{origin:'1e5'},{packing:'1.001'},
    {packing:'abc'},{lineRate:'100.01'},{lineRate:''},{cardRate:'100'},{method:'bad'},{currency:'BAD'}]) {
    is(quote({...sample,...invalid}).ready,false,'Invalid input ' + JSON.stringify(invalid));
  }
  is(parse('12,345.67'),1234567,'grouped amount');
  is(parse('1234,56'),123456,'decimal comma');
  is(parse(''),null,'empty amount');
  is(parse('.7'),70,'short decimal');

  // Independent brute-force cent search for small inputs across a range of rates.
  let cases = 0;
  const str = n => (n/100).toFixed(2);
  for (let sub=1;sub<=950;sub+=13) for (const lr of [0, 1, 1500, 1750, 3300, 4750, 5000, 7300, 10000]) {
    for (const fr of [0, 325, 500, 997, 9999]) {
      const input = {subtotal:str(sub),origin:'0',lineRate:str(lr),cardRate:str(fr),packing:'500'};
      const q = quote(input);
      const line = Math.floor((sub*lr+5000)/10000);
      let best = null;
      for (let b=0;b<=sub;b++) {
        const due = Math.round((line+b)*10000/(10000-fr));
        if (due <= sub - line) best = b;
      }
      is(q.cap.maxBinder,best,'limit ' + JSON.stringify(input));
      is(q.balance+q.deposit,q.total,'deposit and balance');
      is(q.pickup+q.delivery,q.balance,'split');
      if (best !== null) {
        is(quote({...input,origin:str(best)}).allowed,true,'at limit');
        is(quote({...input,origin:str(best+1)}).allowed,false,'one cent above');
      } else is(q.allowed,false,'impossible even at zero');
      cases++;
    }
  }
  const report = count + ' assertions passed, including ' + cases + ' rate and subtotal combinations.';
  if (typeof document !== 'undefined') document.getElementById('test').textContent = report;
  else console.log(report);
})();
