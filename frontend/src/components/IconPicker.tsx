import { Icon, categoryIcons } from './Icon'

// the icon choice for a category, used by the platform, owners and residents suggesting one
export function IconPicker({ value, onChange, label = 'Icon' }: { value: string; onChange: (icon: string) => void; label?: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-bold text-forest-800">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {categoryIcons.map((name) => {
          const active = value === name
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={name}
              onClick={() => onChange(name)}
              className={`btn-press flex size-11 items-center justify-center rounded-xl border-[1.5px] ${
                active ? 'border-forest-800 bg-forest-800 text-leaf-300' : 'border-line bg-white text-forest-800'
              }`}
            >
              <Icon name={name} size={20} stroke={1.8} />
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
