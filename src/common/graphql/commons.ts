const miniorVariants = `
  {id: {_neq: 10130}}
  {id: {_neq: 10131}}
  {id: {_neq: 10132}}
  {id: {_neq: 10133}}
  {id: {_neq: 10134}}
  {id: {_neq: 10135}}
  
  {id: {_neq: 10137}}
  {id: {_neq: 10138}}
  {id: {_neq: 10139}}
  {id: {_neq: 10140}}
  {id: {_neq: 10141}}
  {id: {_neq: 10142}}
`; // since all color Miniors are the same, from 10130 to 10135 meteor, from 10137 to 10142 normal

export const unwantedPokemon = `
  { name: { _nlike: "%-cap%" } }
  { name: { _nlike: "%-rock-star%" } }
  { name: { _nlike: "%-belle%" } }
  { name: { _nlike: "%-pop-star%" } }
  { name: { _nlike: "%-phd%" } }
  { name: { _nlike: "%-libre%" } }
  { name: { _nlike: "%totem%" } }
  { name: { _nlike: "%limited%" } }
  { name: { _nlike: "%-power-construct%" } }
  { name: { _nlike: "%-busted%" } }
  { name: { _nlike: "%-gulping%" } }
  { name: { _nlike: "%-gorging%" } }
  { name: { _nlike: "%sprinting%" } }
  { name: { _nlike: "%swimming%" } }
  { name: { _nlike: "%gliding%" } }
  { name: { _nlike: "%low-power%" } }
  { name: { _nlike: "%drive%" } }
  { name: { _nlike: "%aquatic%" } }
  { name: { _nlike: "%glide%" } }
  { name: { _nlike: "%gmax%" } }
  { name: { _nlike: "%eternamax%" } }
  { name: { _nlike: "%starter%" } }
  { name: { _nlike: "%cosplay%" } }
  { name: { _nlike: "%own-tempo%" } }
  { name: { _nlike: "%battle-bond%" } }
  { name: { _nlike: "%-small%" } }
  { name: { _nlike: "%-large%" } }
  { name: { _nlike: "%-super%" } }
  ${miniorVariants}
`;
