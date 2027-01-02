function apply(s, gifts) {
  if (gifts.blessing) {
    s.health += 8
    s.happiness += 8
    s.knowledge += 8
  }
  s.letter = !!gifts.explore
}
function starLetter(s) {
  if (s.age === 8 && s.letter)
    return {
      title: '星空来信',
      story: '信纸上长出两扇小门。门后传来海潮声，你想去哪儿？',
      options: [
        ['潜入星海，听鲸语', [0, 10, 8, 0], '鲸语'],
        ['踏上月舟，找银砂', [4, 0, 0, 32], '月舟'],
      ],
    }
}
module.exports = { apply, starLetter }
