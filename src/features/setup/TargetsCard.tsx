import { calculateTargets, fmt, kcalToKj, roundTo, ACTIVITY_FACTOR, type TargetInput } from '../../lib/targets'

interface Props {
  input: TargetInput
  title?: string
  openWorking?: boolean
}

export function TargetsCard({ input, title = 'Your daily targets', openWorking = false }: Props) {
  const w = calculateTargets(input)
  const { kcal, proteinG, fatG, carbsG } = w.targets
  const sexTerm = input.sex === 'male' ? '+ 5' : '− 161'
  const [gainLow, gainHigh] = w.weeklyGainKg

  return (
    <section className="card" aria-label={title}>
      <h2>{title}</h2>
      <div className="kcal-hero">
        <strong className="num">{fmt(kcal)}</strong>
        <span>kcal a day</span>
      </div>
      <p className="muted small" style={{ marginTop: 6 }}>
        That's {fmt(roundTo(kcalToKj(kcal), 10))} kJ. Australian labels show kJ; 1 kcal = 4.184 kJ.
      </p>

      <div className="macro-grid">
        <div className="macro">
          <div className="k">Protein</div>
          <div className="v">{proteinG} g</div>
          <div className="d">Builds muscle<br />4&nbsp;kcal/g</div>
        </div>
        <div className="macro">
          <div className="k">Carbs</div>
          <div className="v">{carbsG} g</div>
          <div className="d">Fuels training<br />4&nbsp;kcal/g</div>
        </div>
        <div className="macro">
          <div className="k">Fat</div>
          <div className="v">{fatG} g</div>
          <div className="d">Hormones, flavour<br />9&nbsp;kcal/g</div>
        </div>
      </div>

      <p className="small" style={{ marginTop: 14, marginBottom: 0 }}>
        Aim to gain <b className="num">{fmt(gainLow, 1)}–{fmt(gainHigh, 1)} kg</b> a week. Faster than that is mostly fat.
      </p>

      <details className="working" open={openWorking}>
        <summary>How this was worked out</summary>
        <ol>
          <li>
            <span className="term">BMR</span>: what your body burns lying still all day (Mifflin–St Jeor formula).
            <span className="calc">
              10 × {fmt(input.weightKg, 1)} + 6.25 × {input.heightCm} − 5 × {input.age} {sexTerm} = {fmt(w.bmr, 1)} kcal
            </span>
          </li>
          <li>
            <span className="term">TDEE</span> (total daily energy expenditure): BMR plus everything you do. Eating this
            much keeps your weight flat. 1.55 suits lifting plus regular hiking, climbing or running.
            <span className="calc">
              {fmt(w.bmr, 1)} × {ACTIVITY_FACTOR} = {fmt(w.tdee, 1)} kcal
            </span>
          </li>
          <li>
            <span className="term">Surplus</span>: eating a little above TDEE so you can build muscle. A small surplus is
            a <span className="term">lean bulk</span>: most of the gain is muscle, not fat.
            <span className="calc">
              {fmt(w.tdee, 1)} × {fmt(1 + input.surplusPct / 100, 2)} = {fmt(w.kcalExact, 1)}, rounded to {fmt(kcal)} kcal
            </span>
          </li>
          <li>
            <span className="term">Protein</span>: {fmt(input.proteinGPerKg, 1)} g per kg of bodyweight. Benefit levels
            off around 1.6 g/kg, so this has headroom.
            <span className="calc">
              {fmt(input.proteinGPerKg, 1)} × {fmt(input.weightKg, 1)} = {proteinG} g ({fmt(proteinG * 4)} kcal)
            </span>
          </li>
          <li>
            <span className="term">Fat</span>: a quarter of your calories.
            <span className="calc">
              25% × {fmt(kcal)} = {fmt(w.fatKcal)} kcal ÷ 9 = {fatG} g
            </span>
          </li>
          <li>
            <span className="term">Carbs</span>: whatever calories are left.
            <span className="calc">
              ({fmt(kcal)} − {fmt(proteinG * 4)} − {fmt(w.fatKcal)}) ÷ 4 = {carbsG} g
            </span>
          </li>
        </ol>
        <p className="muted small" style={{ marginBottom: 0 }}>
          These are starting numbers. From milestone 8, the app corrects them every Sunday from your real weight trend.
        </p>
      </details>
    </section>
  )
}
