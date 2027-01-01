# Slash Command Reference

| Command | Description | Source |
| --- | --- | --- |
| `/badges` | Show the badges for moderators. | `src/commands/moderator_toolkit.py::ModeratorToolkit.badges` |
| `/botinfo` | Show who runs the bot and where it is used. | `src/commands/info/about.py::About.botinfo` |
| `/chaos run` | Run a drill right now. | `src/commands/chaos_commands.py::ChaosCommands.run` |
| `/chaos status` | Show the latest drills and how often they run. | `src/commands/chaos_commands.py::ChaosCommands.status` |
| `/clear` | Empty the queue. The current song keeps playing. | `src/commands/queue/removing.py::Removing.clear` |
| `/compliance delete` | Delete the activity log of this server for good (GDPR). | `src/commands/compliance/export.py::ComplianceExport.delete` |
| `/compliance export` | Get the activity log of this server as a file. | `src/commands/compliance/export.py::ComplianceExport.export` |
| `/compliance status` | Show whether the activity log is on and can be exported. | `src/commands/compliance/export.py::ComplianceExport.status` |
| `/concierge request` | Ask us for help, for example with a move or an outage. | `src/commands/concierge_commands.py::ConciergeCommands.request` |
| `/concierge resolve` | Team only: mark a request as done. | `src/commands/concierge_commands.py::ConciergeCommands.resolve` |
| `/concierge usage` | Show how many hours of help are left this month. | `src/commands/concierge_commands.py::ConciergeCommands.usage` |
| `/connect` | Bring me into your voice channel. | `src/commands/connection/joining.py::Connecting.connect` |
| `/disconnect` | Send me out of the voice channel. | `src/commands/connection_commands.py::ConnectionCommands.disconnect` |
| `/dj add-role` | Make a role a DJ role. | `src/commands/dj_commands.py::DJCommands.add_role` |
| `/dj clear` | Remove all DJ roles, so that everyone may skip, stop and sort. | `src/commands/dj_commands.py::DJCommands.clear` |
| `/dj remove-role` | Remove a role from the DJ roles. | `src/commands/dj_commands.py::DJCommands.remove_role` |
| `/dj show` | Show the DJ roles and the latest actions. | `src/commands/dj_commands.py::DJCommands.show` |
| `/favorites clear` | Delete all your favorites. | `src/commands/favorites_commands.py::FavoritesCommands.clear` |
| `/favorites list` | Show your favorite songs. | `src/commands/favorites_commands.py::FavoritesCommands.show` |
| `/favorites play` | Add your favorite songs to the queue. | `src/commands/favorites_commands.py::FavoritesCommands.play` |
| `/favorites remove` | Take a song out of your favorites. | `src/commands/favorites_commands.py::FavoritesCommands.remove` |
| `/greeting remove` | No longer greet me with a song. | `src/commands/greeting_commands.py::GreetingCommands.remove` |
| `/greeting set` | Choose the song that plays when you join. | `src/commands/greeting_commands.py::GreetingCommands.set` |
| `/greeting show` | Which song greets you? | `src/commands/greeting_commands.py::GreetingCommands.show` |
| `/guildinfo` | Show details about this server. | `src/commands/info/server.py::Server.guildinfo` |
| `/help` | Find the right command for what you want to do. | `src/commands/help_commands.py::HelpCommands.help` |
| `/karaoke` | Show the lyrics line by line while the song plays. | `src/commands/quiz_commands.py::QuizCommands.karaoke` |
| `/lavalink` | Show how the music servers are doing. | `src/commands/info/music_server.py::MusicServer.lavalink` |
| `/loop` | Repeat the current song or the whole queue. | `src/commands/music/transport.py::Transport.loop` |
| `/macro` | Use a prepared answer. Only you see it at first. | `src/commands/moderator_toolkit.py::ModeratorToolkit.macro` |
| `/membership checkout` | Book a plan for this server. You pay on Stripe. | `src/commands/membership/checkout.py::Checkout.checkout` |
| `/membership status` | Show the plan of this server. | `src/commands/membership/status.py::MembershipStatus.status` |
| `/mood` | Play a mix that fits your mood. | `src/commands/discover_commands.py::DiscoverCommands.mood` |
| `/move` | Move a song to another place in the queue. | `src/commands/queue/ordering.py::Ordering.move` |
| `/musicchannel create` | Let me create a music channel. | `src/commands/music_channel_commands.py::MusicChannelCommands.create` |
| `/musicchannel off` | Stop using the music channel. The channel itself stays. | `src/commands/music_channel_commands.py::MusicChannelCommands.off` |
| `/musicchannel set` | Use one of your channels as the music channel. | `src/commands/music_channel_commands.py::MusicChannelCommands.choose` |
| `/nowplaying` | Show the current song. The message updates itself. | `src/commands/music/now_playing.py::NowPlaying.nowplaying` |
| `/pause` | Pause the music. | `src/commands/music/transport.py::Transport.pause` |
| `/permissions` | Show what I may do in this channel and what is missing. | `src/commands/info/permissions.py::Permissions.permissions` |
| `/ping` | Check how fast I answer. | `src/commands/info/ping.py::Ping.ping` |
| `/play` | Play a song or a playlist. | `src/commands/music/playing.py::Playing.play` |
| `/playfile` | Play a sound file from your device. | `src/commands/discover_commands.py::DiscoverCommands.playfile` |
| `/playlist delete` | Delete a saved playlist. | `src/commands/queue/playlist_list.py::PlaylistShort.playlist_delete` |
| `/playlist list` | Show all saved playlists of this server. | `src/commands/queue/playlist_list.py::PlaylistShort.playlist_list` |
| `/playlist load` | Add a saved playlist to the queue. | `src/commands/queue/playlist_load.py::PlaylistLoad.playlist_load` |
| `/playlist save` | Save the current queue as a playlist. | `src/commands/queue/playlist_save.py::PlaylistSave.playlist_save` |
| `/playlist sync` | Link a playlist from another service. It stays up to date by itself. | `src/commands/queue/playlist_sync.py::PlaylistSync.playlist_sync` |
| `/privacy games` | May I react when you start a game? | `src/commands/privacy_commands.py::PrivacyCommands.games` |
| `/privacy stats` | Your own statistics: switch them on or off, look at them or delete them. | `src/commands/privacy_commands.py::PrivacyCommands.stats` |
| `/profile set-announcement` | Choose what the message for a new song looks like. | `src/commands/profile/showing.py::ProfileShowing.set_announcement` |
| `/profile set-autoplay` | Let me add matching songs when the queue is empty. | `src/commands/profile/sound.py::ProfileSound.set_autoplay` |
| `/profile set-compliance` | Keep an activity log that you can export. | `src/commands/profile/showing.py::ProfileShowing.set_compliance` |
| `/profile set-mastering` | A little more bass and treble for every song. | `src/commands/profile/sound.py::ProfileSound.set_mastering` |
| `/profile set-volume` | Set the volume I start with on this server. | `src/commands/profile/sound.py::ProfileSound.set_volume` |
| `/profile show` | Show how music plays on this server. | `src/commands/profile/showing.py::ProfileShowing.show` |
| `/queue` | Show the songs in the queue. | `src/commands/queue/showing.py::Showing.queue` |
| `/queueinfo` | Show how long the queue is and what comes next. | `src/commands/queue/showing.py::Showing.queueinfo` |
| `/quiz start` | Start a quiz. The music goes on afterwards. | `src/commands/quiz_commands.py::QuizCommands.start` |
| `/quiz stop` | End the quiz. The music goes on. | `src/commands/quiz_commands.py::QuizCommands.stop` |
| `/radio` | Play a radio station from all over the world. | `src/commands/discover_commands.py::DiscoverCommands.radio` |
| `/remove` | Remove a song from the queue. | `src/commands/queue/removing.py::Removing.remove` |
| `/replay` | Play the current song from the beginning. | `src/commands/music/transport.py::Transport.replay` |
| `/resume` | Continue the paused music. | `src/commands/music/transport.py::Transport.resume` |
| `/scaling evaluate` | Check right now whether more machines are needed. | `src/commands/scaling_commands.py::ScalingCommands.evaluate` |
| `/scaling status` | Show the state of automatic scaling. | `src/commands/scaling_commands.py::ScalingCommands.status` |
| `/settings collaborative` | Choose whether everyone may add songs. | `src/commands/settings_commands.py::SettingsCommands.collaborative` |
| `/settings language` | Choose the language I use on this server. | `src/commands/settings_commands.py::SettingsCommands.language` |
| `/settings queue-limit` | Set how many songs fit in the queue. | `src/commands/settings_commands.py::SettingsCommands.queue_limit` |
| `/shuffle` | Shuffle the songs in the queue. | `src/commands/queue/ordering.py::Ordering.shuffle` |
| `/skip` | Skip the current song. | `src/commands/music/skipping.py::Skipping.skip` |
| `/status` | Show in detail how the bot is running. | `src/commands/info/status.py::Status.status` |
| `/stop` | Stop the music and empty the queue. | `src/commands/music/transport.py::Transport.stop` |
| `/success acknowledge` | Team only: confirm a request. | `src/commands/success/answering.py::SuccessAnswering.acknowledge` |
| `/success contact` | Show your contact person and how to reach them. | `src/commands/success/assigning.py::SuccessAssigning.contact` |
| `/success request` | Send a request to the developer. | `src/commands/success/asking.py::SuccessAsking.request` |
| `/success resolve` | Team only: mark a request as done. | `src/commands/success/answering.py::SuccessAnswering.resolve` |
| `/success schedule` | Team only: set an appointment for a request. | `src/commands/success/planning.py::SuccessPlanning.schedule` |
| `/success set-contact` | Team only: change the contact person. | `src/commands/success/assigning.py::SuccessAssigning.set_contact` |
| `/success status` | See how far your requests are. | `src/commands/success/asking.py::SuccessAsking.status` |
| `/ticket` | Write to our support team. The answer comes as a private message. | `src/commands/support_commands.py::SupportCommands.ticket` |
| `/timeshift` | Jump to a point in the current song. | `src/commands/music/transport.py::Transport.timeshift` |
| `/uptime` | Show how long I have been online. | `src/commands/info/ping.py::Ping.uptime` |
| `/voiceinfo` | Show how well I'm connected to the voice channel. | `src/commands/connection_commands.py::ConnectionCommands.voiceinfo` |
| `/volume` | Set the volume from 0 to 200 percent. | `src/commands/music/volume.py::Volume.volume` |
| `/volume-info` | Show the current volume and the volume I start with. | `src/commands/music/volume.py::Volume.volume_info` |
| `/voteskip` | Vote to skip the current song. | `src/commands/music/skipping.py::Skipping.voteskip` |

## As a chat message

With the default prefix `!`, see `docs/bot.md`.

| Command | Also | Description | Slash command |
| --- | --- | --- | --- |
| `!play` | `!p` | Play a song or a playlist. | `/play` |
| `!search` | – | Search for a song and pick one from the list. | – |
| `!skip` | `!s`, `!next` | Skip the current song. | `/skip` |
| `!voteskip` | `!vs` | Vote to skip the current song. | `/voteskip` |
| `!pause` | – | Pause the music. | `/pause` |
| `!resume` | – | Continue the paused music. | `/resume` |
| `!stop` | – | Stop the music and empty the queue. | `/stop` |
| `!queue` | `!q` | Show the songs in the queue. | `/queue` |
| `!nowplaying` | `!np` | Show the current song. The message updates itself. | `/nowplaying` |
| `!volume` | `!vol`, `!v` | Set the volume from 0 to 200 percent. | `/volume` |
| `!loop` | – | Repeat the current song or the whole queue. | `/loop` |
| `!shuffle` | – | Shuffle the songs in the queue. | `/shuffle` |
| `!replay` | – | Play the current song from the beginning. | `/replay` |
| `!seek` | `!timeshift` | Jump to a point in the current song. | `/timeshift` |
| `!remove` | – | Remove a song from the queue. | `/remove` |
| `!move` | – | Move a song to another place in the queue. | `/move` |
| `!clear` | – | Empty the queue. The current song keeps playing. | `/clear` |
| `!lyrics` | – | Show the lyrics of the current song. | – |
| `!playlist save` | – | Save the current queue as a playlist. | `/playlist save` |
| `!playlist load` | – | Add a saved playlist to the queue. | `/playlist load` |
| `!playlist list` | – | Show all saved playlists of this server. | `/playlist list` |
| `!join` | `!connect` | Bring me into your voice channel. | `/connect` |
| `!leave` | `!disconnect` | Send me out of the voice channel. | `/disconnect` |
| `!help` | – | Find the right command for what you want to do. | `/help` |
