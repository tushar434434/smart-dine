import React from 'react';

const STEPS = ['PENDING_APPROVAL', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED'] as const;

export const StatusStepper: React.FC<{ currentStatus: string }> = ({ currentStatus }) => {
  const activeIdx = STEPS.indexOf(currentStatus as (typeof STEPS)[number]);

  return (
    <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Order progress">
      {STEPS.map((step, idx) => {
        const done = activeIdx >= idx;
        const active = activeIdx === idx;
        return (
          <li
            key={step}
            className={`rounded-xl border px-2.5 py-2 text-center transition-all duration-smooth ease-ease-out-snappy ${
              active
                ? 'border-babyblue-600 bg-babyblue-100 text-espresso-900 font-semibold shadow-sm'
                : done
                ? 'border-espresso-700 bg-espresso-900 text-cream-50'
                : 'border-cream-300 bg-cream-50 text-espresso-500'
            }`}
          >
            <span className="block text-[10px] uppercase tracking-wider">{step.replace('_', ' ')}</span>
          </li>
        );
      })}
    </ol>
  );
};
