import asyncio, aiohttp, urllib.parse, re, json

async def test():
  async with aiohttp.ClientSession() as session:
    track = 'Pasoori'
    js_query = urllib.parse.quote(track)
    url = f'https://www.jiosaavn.com/api.php?__call=autocomplete.get&query={js_query}&_format=json&_marker=0&ctx=android'
    async with session.get(url) as res:
      j_data = await res.json(content_type=None)
      for song in j_data['songs']['data'][:3]:
        l_url = f'https://www.jiosaavn.com/api.php?__call=lyrics.getLyrics&lyrics_id={song["id"]}&ctx=web6dot0&api_version=4&_format=json&_marker=0'
        async with session.get(l_url) as l_res:
          l_data = await l_res.json(content_type=None)
          if 'lyrics' in l_data:
            print('SUCCESS:', song['title'])
            return
    print('FAILED TO FIND LYRICS')

asyncio.run(test())
