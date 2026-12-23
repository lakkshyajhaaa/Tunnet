from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
import nltk
from collections import Counter
import re
import asyncio
import aiohttp
import json
import urllib.parse
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import NMF
from sklearn.metrics.pairwise import cosine_similarity
import database

# Ensure stopwords are available
try:
    from nltk.corpus import stopwords
    english_stops = set(stopwords.words('english'))
except LookupError:
    nltk.download('stopwords')
    from nltk.corpus import stopwords
    english_stops = set(stopwords.words('english'))

# Custom Hinglish / Devanagari Stop Words to clean up regional Bollywood analysis
hindi_stop_words = set([
    "hai", "ki", "se", "ko", "aur", "mein", "ke", "ka", "jo", "yeh", "woh", 
    "ek", "tha", "thi", "hain", "toh", "hi", "na", "ne", "kya", "tu", "main", 
    "hum", "par", "bhi", "is", "un", "wo", "ab", "kuch", "sab", "ho", "diya", 
    "hote", "tujhe", "mujhe", "mera", "meri", "tere", "teri", "humare", "sa", 
    "si", "baar", "kaha", "kisi", "hua", "hui", "hue", "nahi", "nahin", "ni", 
    "karo", "kara", "kare", "kar", "liya", "liye", "do", "de", "di", "jab", 
    "tab", "fir", "phir", "pe", "paas", "sirf", "bas", "kabhi", "koi", "jaise", 
    "aise", "waise", "kyun", "kyon", "kahan", "yahan", "wahan", "haan", "yeah", "gonna",
    "है", "की", "से", "को", "और", "में", "के", "का", "जो", "यह", "वह", "एक",
    "था", "थी", "हैं", "तो", "ही", "ना", "ने", "क्या", "तू", "मैं", "हम", "पर",
    "भी", "इस", "उन", "वो", "अब", "कुछ", "सब", "हो", "दिया", "होते", "तुझे",
    "मुझे", "मेरा", "मेरी", "तेरे", "तेरी", "हमारे", "सा", "सी", "बार", "कहा",
    "किसी", "हुआ", "हुई", "हुए", "नही", "नहीं", "नी", "करो", "करा", "करे",
    "कर", "लिया", "लिए", "दो", "दे", "दी", "जब", "तब", "फिर", "पे", "पास",
    "सिर्फ", "बस", "कभी", "कोई", "जैसे", "ऐसे", "वैसे", "क्यों", "कहाँ", "यहाँ", "वहाँ"
])

stop_words = english_stops.union(hindi_stop_words)

async def generate_ai_analysis(lyrics_text):
    prompt = f"""You are an expert multilingual musicologist. Analyze the following lyrics which may contain English, Hindi, and Punjabi code-switching.
Return a STRICT JSON object with the following schema:
{{
  "dominant_themes": ["Theme 1", "Theme 2", "Theme 3"],
  "cultural_context": "A 2-sentence explanation of the cultural motifs and linguistic blend.",
  "emotional_profile": "A 1-sentence summary of the emotional vibe."
}}

Lyrics Sample:
{lyrics_text}
"""
    
    try:
        async with aiohttp.ClientSession() as session:
            payload = {
                "model": "llama3",
                "prompt": prompt,
                "stream": False,
                "format": "json"
            }
            async with session.post("http://127.0.0.1:11434/api/generate", json=payload, timeout=120) as response:
                if response.status == 200:
                    data = await response.json()
                    return json.loads(data["response"])
    except Exception as e:
        print(f"Ollama AI Error: {e}")
        pass
        
    return {
        "dominant_themes": ["Melody", "Rhythm", "Vibe"],
        "cultural_context": "AI Analysis unavailable or timed out. Ensure Ollama is running.",
        "emotional_profile": "Unable to generate emotional profile."
    }

async def categorize_playlist_llm(playlist_name, top_artists):
    prompt = f"""You are an expert musicologist. Based on the Playlist Name and the top artists inside it, categorize the playlist into EXACTLY ONE of the following distinct musical universes:
- "Bollywood & Desi" (Hindi, Punjabi, Indian Pop, Sufi)
- "Electronic & Dance" (EDM, House, Techno, Dubstep)
- "Hip Hop & Rap" (Rap, Trap, R&B)
- "Acoustic & Classical" (Acoustic, Indie Folk, Classical, Lo-Fi)
- "Pop & Vocal" (Western Pop, Mainstream Vocals)
- "Rock & Alternative" (Rock, Metal, Punk, Alternative)

Playlist Name: {playlist_name}
Top Artists: {', '.join(top_artists)}

Return ONLY a JSON object with the key "universe". Example: {{"universe": "Bollywood & Desi"}}"""

    try:
        async with aiohttp.ClientSession() as session:
            payload = {
                "model": "llama3",
                "prompt": prompt,
                "stream": False,
                "format": "json"
            }
            async with session.post("http://127.0.0.1:11434/api/generate", json=payload, timeout=20) as response:
                if response.status == 200:
                    data = await response.json()
                    res = json.loads(data["response"])
                    return res.get("universe", "Pop & Vocal")
    except Exception as e:
        print(f"Ollama Category Error: {e}")
        pass
        
    return "Pop & Vocal"

async def fetch_lyric_async(session, artist, track, track_id=None):
    if track_id:
        cached = database.get_cached_lyrics(track_id)
        if cached:
            return cached
            
    try:
        # Clean track name for regional/Bollywood titles (e.g. remove "(From "Movie")")
        clean_track = re.sub(r'\(.*?\)|\[.*?\]|- .*', '', track).strip()
        
        # Take only the Primary Artist (Indian metadata often has 4+ artists which breaks search engines)
        primary_artist = artist.split(",")[0].strip()
        
        query = urllib.parse.quote(f"{clean_track} {primary_artist}")
        js_query = urllib.parse.quote(clean_track) # JioSaavn is better with just the track name
        
        # 1. JioSaavn Mobile API (Absolute best for Hindi/Punjabi/Bollywood)
        try:
            jiosaavn_url = f"https://www.jiosaavn.com/api.php?__call=autocomplete.get&query={js_query}&_format=json&_marker=0&ctx=android"
            async with session.get(jiosaavn_url, timeout=5) as res:
                if res.status == 200:
                    j_data = await res.json(content_type=None)
                    if "songs" in j_data and "data" in j_data["songs"]:
                        for song in j_data["songs"]["data"][:5]: # Check top 5 hits
                            song_id = song["id"]
                            lyrics_url = f"https://www.jiosaavn.com/api.php?__call=lyrics.getLyrics&lyrics_id={song_id}&ctx=web6dot0&api_version=4&_format=json&_marker=0"
                            async with session.get(lyrics_url, timeout=5) as l_res:
                                if l_res.status == 200:
                                    l_data = await l_res.json(content_type=None)
                                    if l_data and "lyrics" in l_data:
                                        lyric_text = l_data["lyrics"].replace("<br>", "\n")
                                        if track_id:
                                            database.set_cached_lyrics(track_id, lyric_text)
                                        return lyric_text
        except Exception as e:
            pass
            
        # 2. LRCLIB Fuzzy Search (Excellent for English/Western Music)
        async with session.get(f"https://lrclib.net/api/search?q={query}", timeout=5) as res:
            if res.status == 200:
                data = await res.json(content_type=None)
                if data and isinstance(data, list) and len(data) > 0:
                    for match in data:
                        if match.get("plainLyrics"):
                            lyric_text = match["plainLyrics"]
                            if track_id:
                                database.set_cached_lyrics(track_id, lyric_text)
                            return lyric_text
        
        # Lyrics.ovh Fallback
        async with session.get(f"https://api.lyrics.ovh/v1/{artist}/{clean_track}", timeout=5) as res:
            if res.status == 200:
                data = await res.json()
                if data.get("lyrics"):
                    lyric_text = data["lyrics"]
                    if track_id:
                        database.set_cached_lyrics(track_id, lyric_text)
                    return lyric_text
    except Exception:
        pass
    return None

async def extract_lyrics_batch(tracks):
    lyrics_list = []
    async with aiohttp.ClientSession() as session:
        tasks = []
        for t in tracks:
            if t.get("name") and t.get("artists"):
                tasks.append(fetch_lyric_async(session, t["artists"][0]["name"], t["name"], t.get("id")))
        results = await asyncio.gather(*tasks)
        
        for idx, lyric in enumerate(results):
            if lyric:
                lyrics_list.append(lyric)
                if idx < len(tracks):
                    tracks[idx]["lyrics"] = lyric
    return lyrics_list

def extract_thematic_topics(lyrics_list, num_topics=3):
    if len(lyrics_list) < 3:
        return {"Topic 1": ["love", "heart", "feel"], "Topic 2": ["night", "dance", "party"]}
        
    cleaned_docs = []
    for lyric in lyrics_list:
        clean = re.sub(r'\[.*?\]', '', lyric)
        # Use regex that supports international characters (Devanagari, etc.)
        words = re.findall(r'[^\W_]{4,}', clean.lower())
        meaningful = [w for w in words if w not in stop_words]
        cleaned_docs.append(" ".join(meaningful))
        
    if len(cleaned_docs) < 3:
        return {"Topic 1": ["love", "heart", "feel"]}
        
    tfidf = TfidfVectorizer(max_df=0.85, min_df=1, stop_words='english')
    try:
        tfidf_matrix = tfidf.fit_transform(cleaned_docs)
        nmf_model = NMF(n_components=num_topics, random_state=42, init='nndsvd')
        nmf_model.fit(tfidf_matrix)
        
        feature_names = tfidf.get_feature_names_out()
        topics = {}
        for topic_idx, topic in enumerate(nmf_model.components_):
            top_words = [feature_names[i] for i in topic.argsort()[:-5 - 1:-1]]
            topics[f"Theme {topic_idx+1}"] = top_words
        return topics
    except Exception:
        return {"Topic 1": ["love", "heart", "feel"], "Topic 2": ["night", "dance", "party"]}

def generate_hybrid_recommendations(user_lyrics_list, candidate_tracks, listener_genome, primary_pattern):
    """
    Computes a Multi-Modal Hybrid Score:
    (Lyrical TF-IDF Similarity * Lyrical Weight) + (Acoustic DSP Similarity * Acoustic Weight)
    Weight is determined dynamically by the user's Listener Genome.
    """
    if not user_lyrics_list or not candidate_tracks:
        return []
        
    # Combine all user lyrics into one massive "User Profile Document"
    user_doc = " ".join(user_lyrics_list)
    
    # Prepare documents for TF-IDF
    docs = [user_doc]
    valid_candidates = []
    
    for c in candidate_tracks:
        if c.get("lyrics"):
            docs.append(c["lyrics"])
            valid_candidates.append(c)
            
    if len(valid_candidates) == 0:
        return []
        
    # Dynamic Weighting based on Genome
    lyrical_weight = 0.5
    acoustic_weight = 0.5
    if listener_genome.get("vocal_affinity", 50) < 30: # Instrumental listener
        acoustic_weight = 0.9
        lyrical_weight = 0.1
    elif listener_genome.get("lyrical_depth", 50) > 70: # Deep lyrics listener
        acoustic_weight = 0.35
        lyrical_weight = 0.65
        
    # Extended Stopwords to filter out meaningless lyrical matches (including Hindi/Spanglish)
    custom_stopwords = ['english', 'hai', 'na', 'yeh', 'dil', 'main', 'tu', 'ke', 'se', 'ki', 'ko', 'hi', 'ho', 'tha', 'thi', 'the', 'ka', 'ek', 'aur', 'kya', 'bhi', 'jo', 'to', 'ha', 'oh', 'yeah', 'la', 'da', 'di']
    from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
    all_stopwords = list(ENGLISH_STOP_WORDS) + custom_stopwords
        
    tfidf = TfidfVectorizer(max_df=1.0, min_df=1, stop_words=all_stopwords)
    try:
        tfidf_matrix = tfidf.fit_transform(docs)
        feature_names = tfidf.get_feature_names_out()
        
        user_vector = tfidf_matrix[0]
        cosine_sim = cosine_similarity(user_vector, tfidf_matrix[1:]).flatten()
        
        max_sim = cosine_sim.max()
        if max_sim > 0:
            cosine_sim = (cosine_sim / max_sim)
        
        # Advanced Psychological Evidence Mapping
        EVIDENCE_MAP = {
            "Late-Night Reflection": "Its acoustic isolation and melancholic phrasing perfectly mirrors your tendency to seek solitude in music.",
            "High Energy Escapism": "The sheer momentum and vocal drive of this track fuels the escapist adrenaline you subconsciously gravitate toward.",
            "Atmospheric Drift": "Its sweeping spatial reverbs and floating lyrical structure match your desire for music that creates an immersive environment rather than just a melody.",
            "The Memory Collector": "The nostalgic cadence and deeply reflective lyrical footprint of this song anchor the temporal memories you seek in music.",
            "The Sonic Wanderer": "The unconventional structural pacing and exploratory sonic textures of this track satisfy your psychological craving for auditory novelty."
        }
        
        # Initialize Analyzer
        analyzer = SentimentIntensityAnalyzer()
        
        # Attach similarity scores and XAI shared themes
        for idx, candidate in enumerate(valid_candidates):
            lyrical_match = cosine_sim[idx]
            
            # Extract acoustic match from candidate if we processed it (Fallback to 0.7)
            acoustic_match = candidate.get("acoustic_match", 0.7)
            
            final_score = (lyrical_match * lyrical_weight) + (acoustic_match * acoustic_weight)
            candidate["similarity"] = round(final_score * 100)
            
            candidate_vector = tfidf_matrix[idx + 1]
            intersection = user_vector.multiply(candidate_vector).toarray().flatten()
            top_indices = intersection.argsort()[:-4:-1]
            shared_words = [feature_names[i] for i in top_indices if intersection[i] > 0]
            
            # Analyze Sentiment
            sentiment = analyzer.polarity_scores(candidate.get("lyrics", ""))
            compound = sentiment.get("compound", 0)
            
            if compound > 0.6:
                emotion = "overwhelmingly radiant and optimistic emotional profile"
            elif compound > 0.2:
                emotion = "bright and uplifting sentiment"
            elif compound < -0.6:
                emotion = "deeply melancholic and introspective emotional core"
            elif compound < -0.2:
                emotion = "brooding and dark emotional undertone"
            else:
                emotion = "complex, neutral atmospheric narrative"
            
            candidate["why"] = {
                "acoustic_match": round(acoustic_match * 100),
                "lyrical_match": round(lyrical_match * 100),
                "listener_pattern": primary_pattern,
                "shared_traits": shared_words[:3]
            }
            
            # Generate Profound Reasoning
            base_reason = EVIDENCE_MAP.get(primary_pattern, f"This track resonates precisely with the neuro-acoustic profile of a {primary_pattern}.")
            
            # Sentiment Reasoning
            lyrical_reason = f" The track exhibits a {emotion}, anchoring your psychological state."
            
            candidate["match_reason"] = f"Evidence: {base_reason}{lyrical_reason}"
                
        valid_candidates.sort(key=lambda x: x["similarity"], reverse=True)
        return valid_candidates[:5]
        
    except Exception as e:
        print("TFIDF Hybrid Error:", e)
        return []

def analyze_lyrics_sentiment(lyrics_list, tracks=None):
    """
    Runs VADER Sentiment Analysis on a list of song lyrics to extract the emotional matrix.
    Also builds Dynamic NLP Mood Playlists if tracks are provided.
    """
    if not lyrics_list:
        return {}

    analyzer = SentimentIntensityAnalyzer()
    
    total_compound = 0
    total_pos = 0
    total_neg = 0
    total_neu = 0
    
    valid_lyrics = 0
    all_words = []
    
    # Lexical Complexity Counters
    total_words_count = 0
    unique_words = set()
    total_characters = 0
    
    euphoric_mix = []
    melancholy_mix = []
    chill_mix = []
    
    # Process using tracks if provided, otherwise fallback to plain lyrics
    items_to_process = tracks if tracks else lyrics_list
    
    for item in items_to_process:
        lyrics = item.get("lyrics") if isinstance(item, dict) else item
        if not lyrics or len(lyrics.strip()) < 10:
            continue
            
        # Clean lyrics (remove verse/chorus tags)
        clean_text = re.sub(r'\[.*?\]', '', lyrics)
        clean_text = clean_text.replace('\n', ' ')
        
        # Word Frequency Extraction (Supports International Scripts)
        words = re.findall(r'[^\W_]{3,}', clean_text.lower())
        
        # Track Lexical Complexity
        total_words_count += len(words)
        for w in words:
            unique_words.add(w)
            total_characters += len(w)
            
        meaningful_words = [w for w in words if w not in stop_words]
        all_words.extend(meaningful_words)
        
        scores = analyzer.polarity_scores(clean_text)
        
        total_compound += scores['compound']
        total_pos += scores['pos']
        total_neg += scores['neg']
        total_neu += scores['neu']
        
        # Build dynamic playlists if we have track metadata
        if isinstance(item, dict) and item.get("name") and item.get("artists"):
            track_info = {"name": item["name"], "artist": item["artists"][0]["name"], "score": round(scores['compound'] * 100)}
            if scores['compound'] > 0.4:
                euphoric_mix.append(track_info)
            elif scores['compound'] < -0.4:
                melancholy_mix.append(track_info)
            else:
                chill_mix.append(track_info)
        
        valid_lyrics += 1
        
    if valid_lyrics == 0:
        return {}
        
    # Sort dynamic playlists
    euphoric_mix.sort(key=lambda x: x["score"], reverse=True)
    melancholy_mix.sort(key=lambda x: x["score"]) # Most negative first
    chill_mix.sort(key=lambda x: abs(x["score"])) # Closest to 0 first
        
    # Top 10 words
    word_counts = Counter(all_words)
    top_words = dict(word_counts.most_common(10))
        
    # Extract Thematic Topics using NMF
    thematic_topics = extract_thematic_topics(lyrics_list)
    
    # Generate SLM (Ollama) Analysis
    # Synthesize a lyrical sample for the LLM context window (first ~3000 chars)
    lyrics_sample = " ".join([l for l in lyrics_list if l])[:3000]
    generative_ai = asyncio.run(generate_ai_analysis(lyrics_sample))
        
    # Build NLP Vector
    nlp_vector = {
        "overall_sentiment": total_compound / valid_lyrics,
        "positivity": (total_pos / valid_lyrics) * 100,
        "negativity": (total_neg / valid_lyrics) * 100,
        "neutrality": (total_neu / valid_lyrics) * 100,
        "top_words": top_words,
        "thematic_topics": thematic_topics,
        "generative_ai": generative_ai,
        "lyrics_analyzed": valid_lyrics,
        "lexical_complexity": {
            "lexical_diversity_percentage": round((len(unique_words) / total_words_count * 100), 1) if total_words_count > 0 else 0,
            "repetitiveness_index": round((1 - (len(unique_words) / total_words_count)) * 100, 1) if total_words_count > 0 else 0,
            "average_word_length": round((total_characters / total_words_count), 2) if total_words_count > 0 else 0,
            "total_unique_words": len(unique_words)
        },
        "mood_playlists": {
            "Euphoric Mix": euphoric_mix[:5],
            "Melancholy Mix": melancholy_mix[:5],
            "Chill Mix": chill_mix[:5]
        }
    }
    
    return nlp_vector

def generate_evolution_insight(evolution_analysis):
    """
    Analyzes the shift from long_term to short_term Listener Genome to provide
    a psychological insight on why the user abandoned their past music taste.
    """
    if not evolution_analysis or "long_term" not in evolution_analysis or "short_term" not in evolution_analysis:
        return "Your taste profile has remained incredibly consistent. You are deeply anchored to your core sonic identity."
        
    lt = evolution_analysis["long_term"]
    st = evolution_analysis["short_term"]
    
    deltas = {}
    for trait in lt:
        if trait in st:
            deltas[trait] = st[trait] - lt[trait]
            
    if not deltas:
        return "Your musical DNA is a constant anchor in your life."
        
    # Find max shift (positive or negative)
    max_shift_trait = max(deltas.items(), key=lambda x: abs(x[1]))
    trait_name, diff = max_shift_trait
    
    trait_names = {
        "emotionality": "Emotionality",
        "energy_preference": "Energy Preference",
        "atmosphericity": "Atmosphericity",
        "vocal_affinity": "Vocal Affinity",
        "nostalgia_score": "Nostalgic Gravity",
        "exploration_score": "Exploratory Drive",
        "lyrical_depth": "Lyrical Depth"
    }
    
    pretty_name = trait_names.get(trait_name, trait_name)
    
    if abs(diff) < 5:
        return "Your taste profile has shown remarkable resilience over the years. You do not easily abandon the tracks that shaped your past; they remain integral to your present psychological baseline."
        
    if diff > 0:
        insight = f"Your {pretty_name} has surged by {int(diff)}% since your past listening era. The reason you don't listen to your older tracks as much is because you have subconsciously transitioned into a phase that craves MORE {pretty_name.lower()}. The tracks that defined your past simply lack the psychological intensity you require today."
    else:
        insight = f"Over time, your {pretty_name} plummeted by {int(abs(diff))}%. The reason your past tracks no longer resonate is because you have actively evolved away from them. The sonic environment of your past feels too overstimulating or unaligned with your current need for cognitive balance."
        
    return insight
