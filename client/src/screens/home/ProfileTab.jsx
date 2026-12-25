import { useAppStore } from '../../store/useAppStore.js';
import { clearHistory } from '../../store/profile.js';
import IconPicker from '../../ui/IconPicker.jsx';
import InstallCard from '../../ui/InstallCard.jsx';
import NameField from '../../ui/NameField.jsx';
import SoundSwitch from '../../ui/SoundSwitch.jsx';
import { lastGame } from './story.js';

export default function ProfileTab() {
  const profile = useAppStore((s) => s.profile);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const people = Object.entries(profile.people).sort((a, b) => b[1].at - a[1].at).slice(0, 5);
  function forget() {
    if (confirm('Forget your games and the people you played with? Your cards stay.')) updateProfile(clearHistory);
  }
  return (
    <div className="profile-tab scroll-y">
      <section className="glass home-panel">
        <NameField />
        <IconPicker />
        <div className="sound-row"><span>Sound</span><SoundSwitch /></div>
      </section>
      <div className="profile-side">
        <section className="glass home-panel">
          <h2>Your story so far</h2>
          <dl className="home-stats">
            <div><dt>{profile.games === 1 ? 'Game' : 'Games'}</dt><dd>{profile.games}</dd></div>
            <div><dt>{profile.wins === 1 ? 'Win' : 'Wins'}</dt><dd>{profile.wins}</dd></div>
            <div><dt>Win streak</dt><dd>{profile.streak}</dd></div>
          </dl>
          {profile.games === 0 ? <p className="hint tight">Finish a game and it shows up here, with who you played.</p> : (
            <>
              <p className="home-line">{lastGame(profile.last)}</p>
              <div className="home-people">
                {people.map(([who, p]) => <span key={who}><b>{who}</b> {p.games} {p.games === 1 ? 'game' : 'games'}</span>)}
              </div>
              <p className="hint tight">Kept in this browser only. <button className="text-btn" onClick={forget}>Forget it</button></p>
            </>
          )}
        </section>
        <InstallCard />
      </div>
    </div>
  );
}
