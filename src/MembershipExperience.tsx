import { Award, BadgeCheck, Download, FlipHorizontal, Gift, Heart, Shield, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Art, motionAllowed } from './MotionArt';
import { RiveArt } from './RiveArt';
import { UniverseButton, UniverseTooltip } from './Universe';

const WovenCloth = lazy(() => import('./WovenClothPanel'));

export interface MemberModel {
  name: string;
  id: string;
  live?: boolean;
  role: string;
  status: string;
  joined: string;
  goal: number;
  streak: number;
  badges: { label: string; earned: boolean }[];
  certificates: { id: string; title: string; date: string }[];
  gifts: { title: string; status: string }[];
}

type Reveal = { title: string; kind: 'award-badge' | 'certificate'; id?: string };

export default function MembershipExperience({ member }: { member: MemberModel }) {
  const [flipped, setFlipped] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [cloth, setCloth] = useState(true);
  const [reveal, setReveal] = useState<Reveal>();
  const reduced = useReducedMotion();
  const goal = Math.max(1, member.goal);
  const qualified = member.streak >= goal;
  const percent = Math.max(0, Math.min(100, Math.floor(member.streak / goal * 100)));

  return <div className="member-experience">
    <section aria-label="Interactive membership card">
      <div className="member-card-stage">
        <motion.div className="member-card-drag" drag={!reduced} dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
          dragElastic={0.28} dragMomentum={false} onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)}
          animate={{ rotateZ: dragging && !reduced ? -3 : 0 }} transition={{ type: 'spring', stiffness: 440, damping: 23 }}>
          <motion.div className="member-card-faces" animate={{ rotateY: flipped ? 180 : 0 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 21 }}>
            <div className="membership-card-test member-card-front" aria-hidden={flipped} inert={flipped}>
              <div className="row"><strong>{member.live ? <img src="./assets/amora-emblem.svg" width="24" height="24" alt="" /> : <Heart size={20} />} AMORA Foundation</strong><Shield aria-hidden="true" size={22} /></div>
              <div><h2>{member.name}</h2><p>{member.role} · {member.status}</p></div>
              <div className="row"><p>Member ID</p><strong>{member.id}</strong></div>
            </div>
            <div className="member-card-back" aria-hidden={!flipped} inert={!flipped}>
              <div className="row"><strong>Membership details</strong><BadgeCheck size={22} aria-hidden="true" /></div>
              <div><p>{member.live ? 'Account since' : 'Member since'}</p><h2>{member.joined}</h2></div>
              <div className="row"><p>{member.live ? 'Membership ID' : 'Demo member card'}</p><strong>{member.id}</strong></div>
            </div>
          </motion.div>
        </motion.div>
      </div>
      <div className="member-card-actions">
        <button type="button" aria-pressed={flipped} onClick={() => setFlipped(!flipped)}><FlipHorizontal size={17} /> Flip card</button>
        <button type="button" data-act="membercard:pdf"><Download size={17} /> Save card PDF</button>
        <button type="button" data-act="membercard:png"><Download size={17} /> Save card PNG</button>
        {!reduced && <UniverseTooltip label="Card controls" hint="Drag the card and release it to return it to its original position." />}
      </div>
    </section>
    <section className="card">
      <h2>Rewards & achievements</h2>
      <div className="award-grid">
        {member.badges.map(badge => <button key={badge.label} type="button" disabled={!badge.earned} className={badge.earned ? '' : 'locked'}
          onClick={() => setReveal({ title: badge.label, kind: 'award-badge' })}>
          <span className="tagicon"><Award size={21} /></span><strong>{badge.label}</strong><br />
          <small>{badge.earned ? 'Unlocked' : 'Locked'}</small>
        </button>)}
      </div>
    </section>
    <section className="card">
      <h2>Progress toward certificates</h2>
      <div className="member-progress"><div><h3>Consistent Giver Certificate</h3><p className="muted">{Math.min(member.streak, goal)} of {goal} consecutive months</p></div>
        <span className="green">{percent}%</span><RiveArt name="interactive-progress" value={qualified} />
      </div>
      <progress value={percent} max={100} aria-label="Consistent Giver progress" />
      {qualified ? (member.live ? <p className="muted">Eligible for certificate review. Only issued certificates can be downloaded.</p> : <button type="button" onClick={() => setReveal({ title: 'Consistent Giver', kind: 'certificate', id: 'consistent' })}>Reveal certificate</button>)
        : <p className="muted">{Math.max(0, goal - member.streak)} qualifying months remaining.</p>}
    </section>
    <section className="card">
      <h2>Earned certificates</h2>
      {member.certificates.length ? member.certificates.map(certificate => <div className="line" key={certificate.id}>
        <div><h3>{certificate.title}</h3><p className="muted">{certificate.date}</p></div>
        <div className="member-document-actions">
          <button type="button" data-act={`cert:${certificate.id}:pdf`}><Download size={16} /> PDF</button>
          <button type="button" data-act={`cert:${certificate.id}:png`}><Download size={16} /> PNG</button>
          <button type="button" onClick={() => setReveal({ title: certificate.title, kind: 'certificate', id: certificate.id })}>View certificate</button>
        </div>
      </div>) : <p className="empty">No issued certificates yet.</p>}
    </section>
    <section className="card">
      <h2>Leadership recognition</h2>
      {member.role !== 'Member' ? <p className="motion-message"><Shield size={20} /> {member.role}</p>
        : <p className="empty">No leadership recognition recorded.</p>}
    </section>
    <section className="card">
      <h2>Gifts</h2>
      {member.gifts.length ? member.gifts.map((gift, index) => <p className="line" key={index}><Gift size={20} /> {gift.title} · {gift.status}</p>)
        : <p className="empty">No gifts allocated yet.</p>}
    </section>
    {motionAllowed() && <section className="card woven-experience" aria-label="Woven Cloth">
      <div className="row"><h3>Interactive Woven Cloth</h3><UniverseButton variant="browse" onClick={() => setCloth(!cloth)}>{cloth ? 'Close Woven Cloth' : 'View Woven Cloth'}</UniverseButton></div>
      {cloth && <Suspense fallback={<p role="status" className="empty"><Art name="loading-spinner" loop /> Loading Woven Cloth…</p>}><WovenCloth /></Suspense>}
    </section>}
    {reveal && <RevealDialog reveal={reveal} close={() => setReveal(undefined)} />}
  </div>;
}

function RevealDialog({ reveal, close }: { reveal: Reveal; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    const node = dialog.current;
    node?.showModal();
    return () => {
      node?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  const action = reveal.id === 'consistent' ? 'certificate' : `cert:${reveal.id}`;
  return <dialog ref={dialog} aria-label={reveal.title} onCancel={event => { event.preventDefault(); close(); }}>
    <div className="member-reveal">
      <Art name={reveal.kind} icon={Sparkles} />
      <h2>{reveal.title}</h2>
      {reveal.kind === 'certificate' && <div className="member-card-actions">
        <button type="button" data-act={`${action}:pdf`}>Download PDF</button>
        <button type="button" data-act={`${action}:png`}>Download PNG</button>
      </div>}
      <button type="button" onClick={close}>Close</button>
    </div>
  </dialog>;
}
