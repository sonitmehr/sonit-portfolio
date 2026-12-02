import type { CSSProperties } from 'react';
import type { Diagram } from '../types';

const turn = (index: number, total: number) =>
  ({ '--turn': index, '--turns': total }) as CSSProperties;

/** Decorative: everything it shows is also in the quest text. */
export default function QuestDiagram({ diagram }: { diagram: Diagram }) {
  const { kind, steps } = diagram;

  if (kind === 'bars') {
    return (
      <span className="rpg-diagram rpg-d-bars" aria-hidden="true">
        {steps.map((step, index) => (
          <span key={step}>
            <span>{step}</span>
            <span className={index ? 'rpg-d-bar rpg-d-bar-short' : 'rpg-d-bar'} />
          </span>
        ))}
      </span>
    );
  }

  if (kind === 'monitors') {
    return (
      <span className="rpg-diagram" aria-hidden="true">
        <svg className="rpg-d-monitors" viewBox="0 0 300 92">
          {[
            [6, 30, 0],
            [104, 8, 1],
            [202, 22, 2],
          ].map(([x, y, index]) => (
            <g key={index} className="rpg-d-monitor" style={turn(index, 3)}>
              <rect x={x} y={y} width="92" height="56" />
              <path d={`M${x + 38} ${y + 20}h16v16h-16zM${x + 43} ${y + 25}h6v6h-6z`} />
            </g>
          ))}
        </svg>
      </span>
    );
  }

  if (kind === 'merge') {
    return (
      <span className="rpg-diagram rpg-d-merge" aria-hidden="true">
        <span className="rpg-d-inputs">
          {steps.slice(0, -1).map((step, index) => (
            <span key={step} className="rpg-d-step" style={turn(index, steps.length)}>
              {step}
            </span>
          ))}
        </span>
        <span className="rpg-d-joint" />
        <span className="rpg-d-step" style={turn(steps.length - 1, steps.length)}>
          {steps[steps.length - 1]}
        </span>
      </span>
    );
  }

  return (
    <span className="rpg-diagram rpg-d-flow" aria-hidden="true">
      {steps.map((step, index) => (
        <span key={step} className="rpg-d-step" style={turn(index, steps.length)}>
          {step}
        </span>
      ))}
    </span>
  );
}
