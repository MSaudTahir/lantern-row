import { useAppStore } from '../../store/useAppStore.js';
import { deleteFromServer, forgetGames, saveOnServer } from '../../net/device.js';
import { ask } from '../../ui/ask.js';
import IconPicker from '../../ui/IconPicker.jsx';
import InstallCard from '../../ui/InstallCard.jsx';
import NameField from '../../ui/NameField.jsx';
import SoundSwitch from '../../ui/SoundSwitch.jsx';
import { lastGame } from './story.js';

export default function ProfileTab() {
  const profile = useAppStore((s) => s.profile);
  const saved = useAppStore((s) => s.saved);
  const wantsSaving = useAppStore((s) => s.wantsSaving);
  const people = Object.entries(profile.people).sort((a, b) => b[1].at - a[1].at).slice(0, 5);
  async function forget() {
    if (await ask('Forget your games?', { body: 'Your counts and the people you played with go. Your cards stay.', yes: 'Forget them' })) forgetGames();
  }
  async function remove() {
    if (await ask('Delete from the server?', { body: 'Your name, picture and counts go. They stay in this browser.', yes: 'Delete' })) deleteFromServer();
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
              {profile.last && <p className="home-line">{lastGame(profile.last)}</p>}
              <div className="home-people">
                {people.map(([who, p]) => <span key={who}><b>{who}</b> {p.games} {p.games === 1 ? 'game' : 'games'}</span>)}
              </div>
              <p className="hint tight"><button className="text-btn" onClick={forget}>Forget these games</button></p>
            </>
          )}
          {saved && <p className="hint tight">Your name, picture and counts are saved on the server for this browser, with no login. <button className="text-btn" onClick={remove}>Delete them</button></p>}
          {saved === false && !wantsSaving && <p className="hint tight">Kept in this browser only. <button className="text-btn" onClick={saveOnServer}>Save on the server</button></p>}
        </section>
        <InstallCard />
      </div>
    </div>
  );
}
