import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { controlStyles, panelStyles } from '../../components/uiStyles';
import { Select } from '../../components/Select';
import { formatDate } from '../../lib/presentation';
import { outcomes, postTitle, type TrackedPost } from './tracking';

/** Feedback from every tracked clip in one list, so the next clip starts from what the team already learned. */
export function TeamLessons({ posts }: { posts: TrackedPost[] }) {
  const [brand, setBrand] = useState('');
  const [showAll, setShowAll] = useState(false);
  const all = posts.flatMap((post) => post.feedback.map((entry) => ({ post, entry })))
    .sort((a, b) => Date.parse(b.entry.created_at) - Date.parse(a.entry.created_at));
  if (!all.length) return null;
  const brands = [...new Set(all.flatMap(({ post }) => post.source_report?.brand_name ?? []))].sort();
  const lessons = all.filter(({ post }) => !brand || post.source_report?.brand_name === brand);

  return <section className={`${panelStyles} track-panel mb-6 p-5 sm:p-6`} aria-labelledby="team-lessons">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="team-lessons">สิ่งที่ทีมเรียนรู้</h2>
        <p className="mt-1 text-sm text-muted">{outcomes.map(({ value, label }) =>
          `${label} ${lessons.filter(({ entry }) => entry.outcome === value).length}`).join(' · ')}</p>
      </div>
      {brands.length > 1 && <label className="block w-full sm:w-56">
        <span className="mb-1 block text-xs font-semibold text-muted">แบรนด์จากรายงานที่เชื่อม</span>
        <Select value={brand} onChange={(event) => setBrand(event.target.value)} className={`${controlStyles} w-full text-sm`}>
          <option value="">ทุกแบรนด์</option>
          {brands.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>
      </label>}
    </div>
    <ul className="mt-4 grid gap-3 lg:grid-cols-3">
      {(showAll ? lessons : lessons.slice(0, 3)).map(({ post, entry }) => <li key={entry.id} className="rounded-xl border border-line bg-canvas p-4 text-sm">
        <p className="font-semibold">{outcomes.find(({ value }) => value === entry.outcome)?.label}
          {post.source_report && ` · ${post.source_report.brand_name}`}</p>
        {post.recommendation && <p className="mt-2 line-clamp-3 whitespace-pre-wrap leading-[1.7]"><strong>ลองทำ:</strong> {post.recommendation}</p>}
        {entry.observations && <p className="mt-2 whitespace-pre-wrap"><strong>เรียนรู้:</strong> {entry.observations}</p>}
        {entry.next_action && <p className="mt-2 whitespace-pre-wrap"><strong>ทดลองต่อ:</strong> {entry.next_action}</p>}
        <p className="mt-2 text-xs text-muted">{entry.author} · {formatDate(entry.created_at)} · <Link to={`?post=${post.id}`}
          className="font-semibold text-link hover:underline">{postTitle(post)}</Link></p>
      </li>)}
    </ul>
    {lessons.length > 3 && <div className="mt-4"><Button aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
      {showAll ? 'ย่อรายการ' : `ดูทั้งหมด ${lessons.length} รายการ`}</Button></div>}
  </section>;
}
