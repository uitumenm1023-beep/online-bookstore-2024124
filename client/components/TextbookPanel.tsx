import {useEffect, useState} from 'react';
import {getCourseBooks, getCourses} from '../api';
import type {Course, CourseBook} from '../types';
import {formatPrice, stockLabel} from './format';
import {StatusMessage} from './StatusMessage';

/** Individual extension (spec 004): select a course → its textbooks from course_books JOIN books. */
export function TextbookPanel({onSelect}: {onSelect: (id: number) => void}) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesState, setCoursesState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [courseId, setCourseId] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const [books, setBooks] = useState<CourseBook[]>([]);
  const [booksState, setBooksState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');

  useEffect(() => {
    const c = new AbortController();
    getCourses(c.signal).then(list => { setCourses(list); setCoursesState('ok'); })
      .catch(() => { if (!c.signal.aborted) setCoursesState('error'); });
    return () => c.abort();
  }, []);

  useEffect(() => {
    if (courseId === null) return;
    const c = new AbortController();
    setBooksState('loading');
    getCourseBooks(courseId, all, c.signal).then(b => { setBooks(b); setBooksState('ok'); })
      .catch(() => { if (!c.signal.aborted) setBooksState('error'); });
    return () => c.abort();
  }, [courseId, all]);

  const course = courses.find(c => c.id === courseId);
  return <section aria-labelledby="textbook-title">
    <p className="eyebrow">Individual extension · courses M:N books</p>
    <h2 id="textbook-title">University Textbook Store</h2>
    {coursesState === 'loading' && <StatusMessage>Loading courses…</StatusMessage>}
    {coursesState === 'error' && <StatusMessage error>Could not load courses.</StatusMessage>}
    {coursesState === 'ok' && <div className="search">
      <label htmlFor="course">Course</label>
      <select id="course" value={courseId ?? ''} onChange={e => setCourseId(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Choose a course…</option>
        {courses.map(c => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
      </select>
      <label className="checkbox"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> Include optional reading</label>
    </div>}
    {booksState === 'loading' && <StatusMessage>Loading textbooks…</StatusMessage>}
    {booksState === 'error' && <StatusMessage error>Could not load textbooks for this course.</StatusMessage>}
    {booksState === 'ok' && course && (books.length === 0
      ? <StatusMessage>{course.code} has no {all ? '' : 'required '}textbooks yet.</StatusMessage>
      : <>
        <h3>{all ? 'Textbooks' : 'Required textbooks'} for {course.code} ({books.length})</h3>
        <ul className="book-list" aria-label={`Textbooks for ${course.code}`}>{books.map(b => <li key={b.id} className="book-card" data-book-id={b.id}>
          <button type="button" className="link" onClick={() => onSelect(b.id)}>{b.title}</button>
          <span className="muted">{b.author} · {b.required ? 'Required' : 'Optional'}</span>
          <span className="book-meta"><strong>{formatPrice(b.priceCents)}</strong>
            <span className={b.stock === 0 ? 'stock out' : 'stock'}>{stockLabel(b.stock)}</span></span>
        </li>)}</ul>
      </>)}
  </section>;
}
