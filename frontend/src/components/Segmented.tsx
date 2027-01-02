interface SegmentedProps<T extends string> {
  /** Lido pelo leitor de tela; as opções já dizem do que se trata. */
  legend: string
  name: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Escolha entre poucas opções, todas à vista. A marca desliza até a escolhida. */
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  const { options, value } = props
  const index = options.findIndex((option) => option.value === value)
  return (
    <fieldset
      className="relative grid well rounded-[12px] p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <legend className="sr-only">{props.legend}</legend>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-control bg-action transition-transform duration-250 ease-out motion-reduce:transition-none"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((option) => (
        <label
          key={option.value}
          className={`relative grid min-h-11 place-items-center rounded-control font-semibold transition-colors duration-150 select-none has-focus-visible:outline-2 has-focus-visible:outline-structure ${
            option.value === value ? 'text-white' : 'text-ink/80 hover:text-ink'
          }`}
        >
          <input
            type="radio"
            name={props.name}
            value={option.value}
            className="absolute inset-0 size-full cursor-pointer appearance-none outline-none"
            checked={option.value === value}
            onChange={() => props.onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
