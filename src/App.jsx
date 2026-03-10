import { useState, useEffect, useCallback } from 'react';

const c = {
  bg: '#09090b', card: '#18181b', border: '#27272a', text: '#fafafa',
  muted: '#a1a1aa', dim: '#71717a', accent: '#6366f1', accent2: '#10b981',
  warning: '#f59e0b', pink: '#ec4899', cyan: '#06b6d4',
};

const fmt = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmt2 = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n) => `${n.toFixed(1)}%`;

const CAR_URL = 'https://magic-man-us.github.io/HowMuchCarCanIAfford/';
const HOME_URL = 'https://magic-man-us.github.io/HowMuchHouseCanIAfford/';

function calculatePayment(principal, annualRate, months) {
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * (r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

function calculateMortgagePayment(principal, annualRate, years) {
  const months = years * 12;
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * (r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

function computeCarNumbers(s) {
  const monthlyIncome = s.totalIncome / 12;
  const isUsed = s.vehicleCondition === 'Used' || s.vehicleCondition === 'CPO';
  const rate60 = isUsed ? s.usedRate60 : s.newRate60;
  const rate48 = isUsed ? s.usedRate48 : s.newRate48;
  const downPayment = s.vehiclePrice * (s.downPaymentPercent / 100);
  const tradeInEquity = s.tradeInValue - s.tradeInPayoff;
  const negativeEquity = Math.max(0, -tradeInEquity);
  const tradeInCredit = Math.max(0, tradeInEquity);
  const taxableAmount = Math.max(0, s.vehiclePrice - tradeInCredit);
  const salesTax = taxableAmount * (s.salesTaxRate / 100);
  const totalFees = s.dealerFees + s.titleAndRegistration + s.gapInsurance + s.extendedWarranty;
  const loanAmount = Math.max(0, s.vehiclePrice + salesTax + totalFees + negativeEquity - downPayment - tradeInCredit);
  const outTheDoor = s.vehiclePrice + salesTax + totalFees - tradeInCredit;
  const payment60 = calculatePayment(loanAmount, rate60, 60);
  const payment48 = calculatePayment(loanAmount, rate48, 48);
  const totalInsurance = (s.liabilityInsurance || 0) + (s.collisionInsurance || 0) + (s.comprehensiveInsurance || 0);

  const isEv = s.vehicleFuelType === 'EV';
  const isPhev = s.vehicleFuelType === 'PHEV';
  let monthlyFuel;
  if (isEv) {
    monthlyFuel = s.milesPerKwh > 0 ? (s.annualMileage / 12 / s.milesPerKwh) * s.electricityCostPerKwh : 0;
  } else if (isPhev) {
    const elec = s.milesPerKwh > 0 ? (s.annualMileage / 12 / s.milesPerKwh) * s.electricityCostPerKwh : 0;
    const gas = s.mpg > 0 ? (s.annualMileage / 12 / s.mpg) * s.fuelCostPerGallon : 0;
    monthlyFuel = (elec * 0.6) + (gas * 0.4);
  } else {
    monthlyFuel = s.mpg > 0 ? (s.annualMileage / 12 / s.mpg) * s.fuelCostPerGallon : 0;
  }

  const monthlyRecurring = (s.parkingCost || 0) + (s.tollsCost || 0) +
    ((s.registrationRenewal || 0) + (s.stateInspection || 0) + (s.evRegistrationSurcharge || 0)) / 12;
  const monthlyOwnership = totalInsurance + s.maintenanceCost + monthlyFuel + monthlyRecurring;
  const totalMonthly60 = payment60 + monthlyOwnership;
  const totalInterest60 = (payment60 * 60) - loanAmount;

  // EV credit
  const isEvOrPhev = isEv || isPhev;
  let federalCredit = 0;
  if (isEvOrPhev) {
    const isNew = s.vehicleCondition === 'New';
    if (isNew) {
      const limit = s.filingStatus === 'joint' ? 300000 : 150000;
      if (s.totalIncome <= limit) federalCredit = 7500;
    } else {
      const limit = s.filingStatus === 'joint' ? 150000 : 75000;
      if (s.totalIncome <= limit && s.vehiclePrice <= 25000) federalCredit = 4000;
    }
  }
  const totalEvCredit = federalCredit + (isEvOrPhev ? (s.stateEvIncentive || 0) : 0);

  return {
    monthlyIncome,
    loanPayment: payment60,
    totalMonthly: totalMonthly60,
    monthlyOwnership,
    totalInsurance,
    monthlyFuel,
    maintenanceCost: s.maintenanceCost,
    monthlyRecurring,
    loanAmount,
    outTheDoor,
    downPayment,
    salesTax,
    totalFees,
    totalInterest: totalInterest60,
    rate: rate60,
    vehiclePrice: s.vehiclePrice,
    fuelType: s.vehicleFuelType,
    evCredit: totalEvCredit,
    fiveYearCost: (payment60 * 60) + (monthlyOwnership * 60) + salesTax + totalFees,
  };
}

function computeHomeNumbers(s) {
  const monthlyIncome = s.totalIncome / 12;
  const downPayment = s.homePrice * (s.downPaymentPercent / 100);
  const loanAmount = s.homePrice - downPayment;
  const monthlyTax = (s.homePrice * (s.propertyTaxRate / 100)) / 12;
  const isJumbo = loanAmount > 726200;

  const rate = isJumbo ? s.rateJumbo30Base : s.rate30Base;
  const pointsReduction = (s.discountPoints || 0) * 0.25;
  const adjustedRate = Math.max(rate - pointsReduction, 0.125);

  let pmi = 0;
  if (s.loanType === 'conventional' && s.downPaymentPercent < 20) pmi = (loanAmount * 0.005) / 12;
  else if (s.loanType === 'fha') pmi = (loanAmount * 0.0055) / 12;
  else if (s.loanType === 'usda') pmi = (loanAmount * 0.0035) / 12;

  const loanPayment = calculateMortgagePayment(loanAmount, adjustedRate, 30);
  const totalMonthly = loanPayment + monthlyTax + s.homeInsurance + pmi + s.hoaFees;
  const monthlyDebt = s.studentLoans + s.carPayment + s.creditCards + s.otherDebt;

  const closingCosts = loanAmount * (s.closingCostPercent / 100);
  const totalInterest = (loanPayment * 360) - loanAmount;

  const fiveYearCost = (totalMonthly * 60);

  return {
    monthlyIncome,
    loanPayment,
    totalMonthly,
    monthlyTax,
    homeInsurance: s.homeInsurance,
    pmi,
    hoaFees: s.hoaFees,
    loanAmount,
    downPayment,
    homePrice: s.homePrice,
    rate: adjustedRate,
    totalInterest,
    monthlyDebt,
    closingCosts,
    fiveYearCost,
  };
}

function Card({ title, accent, children, style }) {
  return (
    <div style={{
      background: c.card, borderRadius: 16, border: `1px solid ${c.border}`,
      padding: 24, position: 'relative', overflow: 'hidden', ...style,
    }}>
      {accent && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: accent }} />}
      {title && <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, color: c.text }}>{title}</h3>}
      {children}
    </div>
  );
}

function StatBox({ label, value, sub, color }) {
  return (
    <div style={{ background: '#0a0a0b', borderRadius: 12, padding: 16, textAlign: 'center' }}>
      <div style={{ fontSize: 11, color: c.muted, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || c.text }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: c.dim, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function Row({ label, value, color, border }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: border ? `1px solid ${c.border}22` : 'none' }}>
      <span style={{ fontSize: 13, color: c.muted }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 500, color: color || c.text }}>{value}</span>
    </div>
  );
}

function MissingState({ label, url, icon }) {
  return (
    <Card style={{ textAlign: 'center', padding: '40px 24px' }}>
      <div style={{ fontSize: 32, marginBottom: 12 }}>{icon}</div>
      <div style={{ fontSize: 14, color: c.muted, marginBottom: 16 }}>
        No {label} data found. Open the calculator to set your inputs.
      </div>
      <a href={url} rel="noopener noreferrer" style={{
        display: 'inline-block', padding: '10px 24px', background: c.accent,
        color: c.text, borderRadius: 10, textDecoration: 'none', fontSize: 13, fontWeight: 600,
      }}>
        Open {label} Calculator
      </a>
    </Card>
  );
}

function BarSegment({ label, value, total, color }) {
  const widthPct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
      <span style={{ fontSize: 12, color: c.muted, width: 100, flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1, height: 20, background: '#0a0a0b', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ width: `${widthPct}%`, height: '100%', background: color, borderRadius: 6, minWidth: widthPct > 0 ? 2 : 0 }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 600, color, width: 70, textAlign: 'right', flexShrink: 0 }}>{fmt2(value)}</span>
    </div>
  );
}

export default function App() {
  const [carState, setCarState] = useState(null);
  const [homeState, setHomeState] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadStates = useCallback(() => {
    try {
      const car = localStorage.getItem('car-calc-state');
      const home = localStorage.getItem('home-calc-state');
      setCarState(car ? JSON.parse(car) : null);
      setHomeState(home ? JSON.parse(home) : null);
      setLastUpdated(new Date());
    } catch {}
  }, []);

  useEffect(() => {
    loadStates();
    const handleStorage = (e) => {
      if (e.key === 'car-calc-state' || e.key === 'home-calc-state') loadStates();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [loadStates]);

  const car = carState ? computeCarNumbers(carState) : null;
  const home = homeState ? computeHomeNumbers(homeState) : null;

  const hasBoth = car && home;

  // Combined numbers
  const income = car?.monthlyIncome || home?.monthlyIncome || 0;
  const totalHousing = home ? home.totalMonthly : 0;
  const totalAuto = car ? car.totalMonthly : 0;
  const otherDebt = home ? home.monthlyDebt : (car ? (carState.mortgagePayment + carState.studentLoans + carState.creditCards + carState.otherDebt) : 0);
  const totalObligations = totalHousing + totalAuto + otherDebt;
  const cashFlow = income - totalObligations;
  const totalDTI = income > 0 ? (totalObligations / income) * 100 : 0;

  const dtiColor = (d) => d <= 28 ? '#4ade80' : d <= 36 ? '#facc15' : d <= 43 ? '#fb923c' : '#f87171';
  const dtiLabel = (d) => d <= 28 ? 'Comfortable' : d <= 36 ? 'Manageable' : d <= 43 ? 'Stretched' : 'Overextended';

  return (
    <div style={{ minHeight: '100vh', background: c.bg, color: c.text, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Nav Rail */}
      <div style={{
        width: 72, background: '#0a0a0b', borderRight: `1px solid ${c.border}`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 20,
        position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 50,
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 20, width: '100%', padding: '0 6px' }}>
          <a href={CAR_URL} rel="noopener noreferrer" style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            padding: '8px 4px', borderRadius: 10, textDecoration: 'none',
            background: 'transparent', color: c.dim, fontSize: 9, cursor: 'pointer', transition: 'all 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.background = `${c.accent}10`; e.currentTarget.style.color = c.muted; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = c.dim; }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 17h14M5 17a2 2 0 0 1-2-2V9l2.5-5h13L21 9v6a2 2 0 0 1-2 2M5 17a2 2 0 1 0 4 0m6 0a2 2 0 1 0 4 0"/></svg>
            Auto
          </a>
          <a href={HOME_URL} rel="noopener noreferrer" style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            padding: '8px 4px', borderRadius: 10, textDecoration: 'none',
            background: 'transparent', color: c.dim, fontSize: 9, cursor: 'pointer', transition: 'all 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.background = `${c.accent}10`; e.currentTarget.style.color = c.muted; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = c.dim; }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            Home
          </a>
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            padding: '8px 4px', borderRadius: 10,
            background: `${c.accent}20`, color: c.accent, fontSize: 9, fontWeight: 600,
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>
            Dash
          </div>
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 16, width: '100%', padding: '0 6px' }}>
          <button onClick={loadStates} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            padding: '8px 4px', borderRadius: 8, border: 'none',
            background: 'transparent', color: c.muted, cursor: 'pointer', fontSize: 9, width: '100%',
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/><path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14"/></svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ marginLeft: 72, padding: '24px 32px', maxWidth: 1200 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Financial Dashboard</h1>
            <p style={{ color: c.dim, fontSize: 14 }}>
              Aggregated view of your housing and auto costs
              {lastUpdated && <span> · Last refreshed {lastUpdated.toLocaleTimeString()}</span>}
            </p>
          </div>
        </div>

        {/* Missing state warnings */}
        {(!car || !home) && (
          <div style={{ display: 'grid', gridTemplateColumns: !car && !home ? '1fr 1fr' : '1fr', gap: 20, marginBottom: 24 }}>
            {!car && <MissingState label="Auto" url={CAR_URL} icon="🚗" />}
            {!home && <MissingState label="Home" url={HOME_URL} icon="🏠" />}
          </div>
        )}

        {/* KPI Strip */}
        {(car || home) && (
          <div style={{ background: `linear-gradient(135deg, ${c.accent}15, ${c.accent2}10)`, borderRadius: 16, border: `1px solid ${c.accent}30`, padding: 24, marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: hasBoth ? 'repeat(5, 1fr)' : 'repeat(3, 1fr)', gap: 20 }}>
              <StatBox label="Monthly Income" value={fmt(income)} color={c.accent2} />
              <StatBox label="Total Obligations" value={fmt(totalObligations)} sub={`${pct(totalDTI)} of income`} color={totalDTI > 43 ? '#f87171' : c.warning} />
              <StatBox label="Monthly Cash Flow" value={fmt(cashFlow)} sub={cashFlow > 0 ? 'Remaining after all costs' : 'Deficit'} color={cashFlow > 0 ? '#4ade80' : '#f87171'} />
              {hasBoth && (
                <>
                  <StatBox label="Total DTI" value={pct(totalDTI)} sub={dtiLabel(totalDTI)} color={dtiColor(totalDTI)} />
                  <StatBox label="Obligations Ratio" value={`${Math.round((totalHousing / (totalObligations || 1)) * 100)}/${Math.round((totalAuto / (totalObligations || 1)) * 100)}`} sub="Housing / Auto split" color={c.cyan} />
                </>
              )}
            </div>
          </div>
        )}

        {/* Monthly Breakdown Bar Chart */}
        {(car || home) && (
          <Card title="Monthly Obligations Breakdown" style={{ marginBottom: 24 }}>
            {home && (
              <>
                <div style={{ fontSize: 11, fontWeight: 600, color: c.accent, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Housing</div>
                <BarSegment label="Mortgage" value={home.loanPayment} total={totalObligations} color={c.accent} />
                <BarSegment label="Property Tax" value={home.monthlyTax} total={totalObligations} color="#818cf8" />
                <BarSegment label="Insurance" value={home.homeInsurance} total={totalObligations} color="#a78bfa" />
                {home.pmi > 0 && <BarSegment label="PMI" value={home.pmi} total={totalObligations} color="#c084fc" />}
                {home.hoaFees > 0 && <BarSegment label="HOA" value={home.hoaFees} total={totalObligations} color="#e879f9" />}
              </>
            )}
            {car && (
              <>
                <div style={{ fontSize: 11, fontWeight: 600, color: c.accent2, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: home ? 16 : 0 }}>Auto</div>
                <BarSegment label="Loan Payment" value={car.loanPayment} total={totalObligations} color={c.accent2} />
                <BarSegment label="Insurance" value={car.totalInsurance} total={totalObligations} color="#34d399" />
                <BarSegment label="Fuel" value={car.monthlyFuel} total={totalObligations} color="#fbbf24" />
                <BarSegment label="Maintenance" value={car.maintenanceCost} total={totalObligations} color="#fb923c" />
                {car.monthlyRecurring > 0 && <BarSegment label="Recurring" value={car.monthlyRecurring} total={totalObligations} color="#f472b6" />}
              </>
            )}
            {otherDebt > 0 && (
              <>
                <div style={{ fontSize: 11, fontWeight: 600, color: c.dim, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginTop: 16 }}>Other Debt</div>
                <BarSegment label="Monthly Debt" value={otherDebt} total={totalObligations} color={c.dim} />
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 0 0', marginTop: 12, borderTop: `1px solid ${c.border}` }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>Total Monthly</span>
              <span style={{ fontSize: 20, fontWeight: 700, color: c.warning }}>{fmt2(totalObligations)}</span>
            </div>
          </Card>
        )}

        {/* Side-by-side detail cards */}
        {hasBoth && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
            {/* Housing Card */}
            <Card title="Housing Summary" accent={c.accent}>
              <Row label="Home Price" value={fmt(home.homePrice)} border />
              <Row label="Down Payment" value={fmt(home.downPayment)} border />
              <Row label="Loan Amount" value={fmt(home.loanAmount)} border />
              <Row label="Interest Rate" value={pct(home.rate)} border />
              <Row label="Monthly Payment (P&I)" value={fmt2(home.loanPayment)} border />
              <Row label="Total Monthly (PITI)" value={fmt2(home.totalMonthly)} color={c.accent} border />
              <Row label="Total Interest (30yr)" value={fmt(home.totalInterest)} color="#f87171" />
              <div style={{ marginTop: 16 }}>
                <a href={HOME_URL} rel="noopener noreferrer" style={{
                  display: 'block', textAlign: 'center', padding: '10px', background: `${c.accent}15`,
                  border: `1px solid ${c.accent}40`, borderRadius: 10, color: c.accent,
                  textDecoration: 'none', fontSize: 12, fontWeight: 600,
                }}>Edit in Home Calculator</a>
              </div>
            </Card>

            {/* Auto Card */}
            <Card title="Auto Summary" accent={c.accent2}>
              <Row label="Vehicle Price" value={fmt(car.vehiclePrice)} border />
              <Row label="Down Payment" value={fmt(car.downPayment)} border />
              <Row label="Loan Amount" value={fmt(car.loanAmount)} border />
              <Row label="Interest Rate" value={pct(car.rate)} border />
              <Row label="Loan Payment" value={fmt2(car.loanPayment)} border />
              <Row label="Total Monthly (incl. ownership)" value={fmt2(car.totalMonthly)} color={c.accent2} border />
              <Row label="Total Interest (60mo)" value={fmt(car.totalInterest)} color="#f87171" />
              {car.evCredit > 0 && <Row label="EV Tax Credits" value={fmt(car.evCredit)} color="#4ade80" />}
              <div style={{ marginTop: 16 }}>
                <a href={CAR_URL} rel="noopener noreferrer" style={{
                  display: 'block', textAlign: 'center', padding: '10px', background: `${c.accent2}15`,
                  border: `1px solid ${c.accent2}40`, borderRadius: 10, color: c.accent2,
                  textDecoration: 'none', fontSize: 12, fontWeight: 600,
                }}>Edit in Auto Calculator</a>
              </div>
            </Card>
          </div>
        )}

        {/* Cash Flow Analysis */}
        {(car || home) && (
          <Card title="Monthly Cash Flow" accent={cashFlow > 0 ? '#4ade80' : '#f87171'} style={{ marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 20 }}>
              <StatBox label="Gross Income" value={fmt(income)} color={c.accent2} />
              <StatBox label="All Obligations" value={fmt(totalObligations)} color={c.warning} />
              <StatBox label="Remaining" value={fmt(cashFlow)} sub={`${pct(income > 0 ? (cashFlow / income) * 100 : 0)} of income`} color={cashFlow > 0 ? '#4ade80' : '#f87171'} />
            </div>
            <div style={{ background: '#0a0a0b', borderRadius: 12, padding: 16 }}>
              <div style={{ fontSize: 12, color: c.muted, marginBottom: 8 }}>Income Allocation</div>
              <div style={{ display: 'flex', height: 32, borderRadius: 8, overflow: 'hidden', gap: 2 }}>
                {home && <div style={{ width: `${(totalHousing / income) * 100}%`, background: c.accent, minWidth: 2 }} title={`Housing: ${fmt(totalHousing)}`} />}
                {car && <div style={{ width: `${(totalAuto / income) * 100}%`, background: c.accent2, minWidth: 2 }} title={`Auto: ${fmt(totalAuto)}`} />}
                {otherDebt > 0 && <div style={{ width: `${(otherDebt / income) * 100}%`, background: c.dim, minWidth: 2 }} title={`Debt: ${fmt(otherDebt)}`} />}
                {cashFlow > 0 && <div style={{ width: `${(cashFlow / income) * 100}%`, background: '#4ade8033', minWidth: 2 }} title={`Remaining: ${fmt(cashFlow)}`} />}
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
                {home && <span style={{ fontSize: 11, color: c.accent }}>Housing {pct((totalHousing / income) * 100)}</span>}
                {car && <span style={{ fontSize: 11, color: c.accent2 }}>Auto {pct((totalAuto / income) * 100)}</span>}
                {otherDebt > 0 && <span style={{ fontSize: 11, color: c.dim }}>Debt {pct((otherDebt / income) * 100)}</span>}
                {cashFlow > 0 && <span style={{ fontSize: 11, color: '#4ade80' }}>Free {pct((cashFlow / income) * 100)}</span>}
              </div>
            </div>
          </Card>
        )}

        {/* 5-Year Cost Comparison */}
        {hasBoth && (
          <Card title="5-Year Cost Projection" accent={c.warning} style={{ marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              <StatBox label="Housing (5yr)" value={fmt(home.fiveYearCost)} sub="Mortgage + Tax + Insurance" color={c.accent} />
              <StatBox label="Auto (5yr)" value={fmt(car.fiveYearCost)} sub="Loan + Ownership + Fees" color={c.accent2} />
              <StatBox label="Combined (5yr)" value={fmt(home.fiveYearCost + car.fiveYearCost)} sub="Total housing + auto" color={c.warning} />
            </div>
            <div style={{ marginTop: 16, background: '#0a0a0b', borderRadius: 12, padding: 16 }}>
              <Row label="Total Interest Paid (combined)" value={fmt(home.totalInterest + car.totalInterest)} color="#f87171" border />
              <Row label="Monthly Average Cost" value={fmt2((home.fiveYearCost + car.fiveYearCost) / 60)} color={c.warning} />
            </div>
          </Card>
        )}

        {/* Single calculator summaries when only one is available */}
        {car && !home && (
          <Card title="Auto Summary" accent={c.accent2} style={{ marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
              <StatBox label="Vehicle Price" value={fmt(car.vehiclePrice)} />
              <StatBox label="Loan Payment" value={fmt2(car.loanPayment)} color={c.accent2} />
              <StatBox label="Total Monthly" value={fmt2(car.totalMonthly)} sub="Incl. ownership" color={c.warning} />
              <StatBox label="Total Interest" value={fmt(car.totalInterest)} color="#f87171" />
            </div>
            <div style={{ marginTop: 16 }}>
              <a href={CAR_URL} rel="noopener noreferrer" style={{
                display: 'block', textAlign: 'center', padding: '10px', background: `${c.accent2}15`,
                border: `1px solid ${c.accent2}40`, borderRadius: 10, color: c.accent2,
                textDecoration: 'none', fontSize: 12, fontWeight: 600,
              }}>Edit in Auto Calculator</a>
            </div>
          </Card>
        )}

        {home && !car && (
          <Card title="Housing Summary" accent={c.accent} style={{ marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
              <StatBox label="Home Price" value={fmt(home.homePrice)} />
              <StatBox label="Mortgage (P&I)" value={fmt2(home.loanPayment)} color={c.accent} />
              <StatBox label="Total PITI" value={fmt2(home.totalMonthly)} sub="Incl. tax & insurance" color={c.warning} />
              <StatBox label="Total Interest" value={fmt(home.totalInterest)} color="#f87171" />
            </div>
            <div style={{ marginTop: 16 }}>
              <a href={HOME_URL} rel="noopener noreferrer" style={{
                display: 'block', textAlign: 'center', padding: '10px', background: `${c.accent}15`,
                border: `1px solid ${c.accent}40`, borderRadius: 10, color: c.accent,
                textDecoration: 'none', fontSize: 12, fontWeight: 600,
              }}>Edit in Home Calculator</a>
            </div>
          </Card>
        )}

        <p style={{ textAlign: 'center', fontSize: 12, color: c.dim, marginTop: 24 }}>
          Data pulled from localStorage. Open each calculator to update values.
        </p>
      </div>
    </div>
  );
}
