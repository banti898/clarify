import { CheckCircle2, AlertTriangle, XCircle, MinusCircle, HelpCircle } from 'lucide-react';
import './components.css';

const STATUS_MAP = {
  Pass: { cls: 'badge-pass', Icon: CheckCircle2 },
  Warning: { cls: 'badge-warning', Icon: AlertTriangle },
  Fail: { cls: 'badge-fail', Icon: XCircle },
  'Not Applicable': { cls: 'badge-neutral', Icon: MinusCircle },
  'Not Tested': { cls: 'badge-neutral', Icon: HelpCircle },
};

const PRIORITY_MAP = {
  Critical: 'badge-critical',
  High: 'badge-high',
  Medium: 'badge-medium',
  Low: 'badge-low',
};

export function StatusBadge({ status }) {
  const entry = STATUS_MAP[status] || STATUS_MAP['Not Tested'];
  const Icon = entry.Icon;
  return (
    <span className={`ui-badge ${entry.cls}`}>
      <Icon size={12} aria-hidden="true" />
      {status || 'Not Tested'}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cls = PRIORITY_MAP[priority] || 'badge-low';
  return <span className={`ui-badge ${cls}`}>{priority || 'Low'}</span>;
}
