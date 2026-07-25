import Movie from "../models/Movie.js";
import Show from "../models/Show.js";
import tmdbApi from "../configs/tmdb.js";

// API to get now playing movies from TMDB API
export const getNowPlayingMovies = async (req, res) => {
  try{
    const [moviesResponse, genresResponse] = await Promise.all([
      tmdbApi.get('/movie/now_playing'),
      tmdbApi.get('/genre/movie/list')
    ]);

    const genreMap = new Map(
      (genresResponse.data.genres || []).map((genre) => [genre.id, genre.name])
    );
    const movies = (moviesResponse.data.results || []).map((movie) => ({
      ...movie,
      _id: movie.id,
      genres: (movie.genre_ids || [])
        .map((id) => ({ id, name: genreMap.get(id) }))
        .filter((genre) => genre.name),
    }));

    res.json({success: true, movies: movies})
  }catch (error){
    console.error(error);
    res.json({success: false, message: error.message})
  }
}

//API to add a new show to the database
export const addShow = async (req, res) =>{
  try {
    const {movieId, showsInput, showPrice} = req.body

    let movie = await Movie.findById(movieId)

    if(!movie) {
      // Fetch movie details and credtis from TMDB API
      const [movieDetailsResponse, movieCreditsResponse] = await Promise.all([
        tmdbApi.get(`/movie/${movieId}`),
        tmdbApi.get(`/movie/${movieId}/credits`)
      ]);
      const movieApiData = movieDetailsResponse.data;
      const movieCreditsData = movieCreditsResponse.data;

      const movieDetails = {
        _id: movieId,
        title: movieApiData.title,
        overview: movieApiData.overview,
        poster_path: movieApiData.poster_path,
        backdrop_path: movieApiData.backdrop_path,
        genres: movieApiData.genres,
        casts: movieCreditsData.cast,
        release_date: movieApiData.release_date,
        original_language: movieApiData.original_language,
        tagline: movieApiData.tagline || "",
        vote_average: movieApiData.vote_average,
        runtime: movieApiData.runtime,
      }

      // Add movie to the database
      movie = await Movie.create(movieDetails);
    }

    const showsToCreate = [];
    showsInput.forEach(show => {
      const showDate = show.date;
      show.time.forEach((time)=>{
        const dateTimeString = `${showDate}T${time}`;
        showsToCreate.push({
          movie: movieId,
          showDateTime: new Date(dateTimeString),
          showPrice,
          occupiedSeats: {}
        })
      })
    });

    if(showsToCreate.length > 0){
      await Show.insertMany(showsToCreate);
    }
    res.json({success: true, message: 'Show Added successfully.'})

  } catch (error) {
     console.error(error);
    res.json({success: false, message: error.message})
  }
}

// API to get all shows from the database
export const getShows = async (req, res ) => {
  try {
    const shows = await Show.find({
      showDateTime: { $gte: new Date() }
    })
    .populate('movie')
    .sort({ showDateTime: 1 });

    const uniqueShows = [
      ...new Map(
        shows.map(show => [show.movie._id.toString(), show.movie])
      ).values()
    ];

    res.json({ success: true, shows: uniqueShows });

  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
}


// API to get a single show from the database
export const getShow = async (req, res) =>{
  try {
    const {movieId} = req.params;
    // get all upcoming shows for the movie
    const shows = await Show.find({movie: movieId, showDateTime: { $gte: new Date() }})

    const movie = await Movie.findById(movieId);
    const dateTime = {};

    shows.forEach((show) => {
      const date = show.showDateTime.toISOString().split("T")[0];
      if(!dateTime[date]){
        dateTime[date] = []
      }
      dateTime[date].push({ time: show.showDateTime, showId: show._id})
    })
    res.json({success:true, movie, dateTime})
  } catch (error) {
    console.error(error);
    res.json({success: false, message: error.message });    
  }
}
