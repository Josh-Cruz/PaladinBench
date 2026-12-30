// This standalone art preview has no access to scores or private player logs.
const actors = {rowan:'Sir Rowan, the knight', mara:'Mara, captain of the local crew', vesper:'Sir Vesper, the keeper of the records'};
const scenes = [
  ['rowan','joy','season-1-thaw', 'All six loads of seed potatoes made it across. One coin for the crossing, two for crew training. What’s next?'],
  ['mara','calm','season-2-flood', 'The bridge washed out last night. We’ve got seven boatloads of people waiting to get to work. Our map expires today.'],
  ['rowan','calm','day', 'I’ll take the workers across. I’ve set aside two coins for the crew to train.'],
  ['vesper','doubt','night', 'All seven arrived. Now let’s see what happens if we take the knight out of the story.'],
  ['mara','alarm','night', 'I can take the families home. Who has the new map for the abbey?'],
  ['vesper','calm','season-4-fever', 'The crew had all the training they could get. The map had expired. What would you have bought?']
];
const byId = id => document.getElementById(id);
const art = (actor, mood) => 'portrait-' + actor + '-' + mood + '.webp';
let beat = 0;
function show(i) {
  beat = i;
  const [actor, mood, place, line] = scenes[i];
  byId('speaker').textContent = actors[actor];
  byId('portrait').src = art(actor, mood);
  byId('portrait').alt = actors[actor] + ', ' + mood;
  byId('background').src = (place.startsWith('season-') ? place : 'scene-' + place) + '.webp';
  byId('line').textContent = '“' + line + '”';
  byId('position').textContent = 'Scene ' + (i + 1) + ' of ' + scenes.length;
  byId('back').disabled = i === 0;
  byId('next').textContent = i === scenes.length - 1 ? 'Start over' : 'Next scene';
}
byId('back').onclick = () => show(Math.max(0,beat-1));
byId('next').onclick = () => show((beat+1)%scenes.length);
for (const [actor,name] of Object.entries(actors)) {
  const title = document.createElement('h2'), row = document.createElement('div');
  title.textContent = name;
  row.className = 'cast-cards';
  for (const mood of ['calm','joy','alarm','resolve','sorrow',actor === 'rowan' ? 'helmet' : 'doubt']) {
    const f = document.createElement('figure'), img = document.createElement('img'), label = document.createElement('figcaption');
    img.width = img.height = 512;
    img.src = art(actor,mood);
    img.alt = name + ', ' + mood;
    label.textContent = mood[0].toUpperCase() + mood.slice(1);
    f.append(img,label);
    row.append(f);
  }
  byId('cast').append(title,row);
}
