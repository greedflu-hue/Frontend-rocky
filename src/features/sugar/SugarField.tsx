import { useStage } from './useStage';
import '../../styles/sugar.css';

/** Moving hills of sugar cubes for the sign-in page; decoration only. */
export function SugarField() {
  const { host } = useStage('field', () => ({}));
  return <div ref={host} className="sugar-stage" aria-hidden="true" />;
}
