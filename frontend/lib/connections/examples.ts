/** Ready to paste. The same files are in docs/examples, tests/connection-examples.test.ts compares them. */
const API = "https://vectobeat.uplytech.de/api/v1"

export const HOME_ASSISTANT = `# secrets.yaml
# vectobeat_key: Bearer YOUR_KEY

# configuration.yaml
rest:
  - resource: ${API}/queue
    scan_interval: 15
    headers:
      Authorization: !secret vectobeat_key
    sensor:
      - name: "VectoBeat song"
        unique_id: vectobeat_song
        icon: mdi:music
        value_template: "{{ value_json.nowPlaying.title[:250] if value_json.nowPlaying else 'off' }}"
        json_attributes_path: "$.nowPlaying"
        json_attributes: [author, duration, uri]
      - name: "VectoBeat queue"
        unique_id: vectobeat_queue
        icon: mdi:playlist-music
        value_template: "{{ value_json.queueLength }}"
    binary_sensor:
      - name: "VectoBeat playing"
        unique_id: vectobeat_playing
        value_template: "{{ value_json.nowPlaying is not none and not value_json.paused }}"

rest_command:
  vectobeat_player:
    url: "${API}/player/{{ action }}"
    method: post
    headers:
      Authorization: !secret vectobeat_key
  vectobeat_volume:
    url: ${API}/player/volume
    method: post
    headers:
      Authorization: !secret vectobeat_key
    content_type: application/json
    payload: '{"volume": {{ volume | int }}}'
  vectobeat_play:
    url: ${API}/queue/tracks
    method: post
    headers:
      Authorization: !secret vectobeat_key
    content_type: application/json
    payload: '{"query": {{ query | to_json }}}'

# Example: pause the music when the doorbell rings
automation:
  - alias: "Pause VectoBeat at the door"
    triggers:
      - trigger: state
        entity_id: binary_sensor.doorbell
        to: "on"
    actions:
      - action: rest_command.vectobeat_player
        data:
          action: pause
`

export const STREAM_DECK = `Every key
  Method   POST
  Headers  Authorization: Bearer YOUR_KEY

Pause
  URL      ${API}/player/pause
Go on
  URL      ${API}/player/resume
Next song
  URL      ${API}/player/skip

Volume to 40 %
  URL           ${API}/player/volume
  Content Type  application/json
  Body          {"volume": 40}

Play a song
  URL           ${API}/queue/tracks
  Content Type  application/json
  Body          {"query": "Eye of the Tiger"}
`
