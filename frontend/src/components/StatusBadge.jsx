const STATUS_LABELS = {
  ongoing: 'Ongoing',
  completed: 'Completed',
  hiatus: 'Hiatus'
};

export function StatusBadge({ status }) {
  const normalized = STATUS_LABELS[status] ? status : 'ongoing';
  return <span className={`status-badge status-${normalized}`}>{STATUS_LABELS[normalized]}</span>;
}
