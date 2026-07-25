import { useEffect, useState } from "react"
import BlurCircle from "../components/BlurCircle"
import MovieCard from "../components/MovieCard"
import Loading from "../components/Loading"
import { apiRequest } from "../lib/api"

const Movies = () =>{
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchShows = async () => {
    try {
      const data = await apiRequest("/api/show/all")
      setMovies(data.shows || [])
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchShows()
  }, [])

  if (loading) return <Loading />

  return movies.length > 0 ? (
    <div className="relative my-40 mb-60 px-6 md:px-16 lg:px-40 xl:px-44 overflow-hidden min-h-[80vh]" >
      <h1 className="text-lg font-medium my-4">Now Showing</h1>
      <div className="flex flex-wrap max-sm:justify-center gap-8" >

        <BlurCircle top="150px" left="0px"/>
        <BlurCircle bottom="50px" right="50px"/>
        {movies.map((movie) => (
          <MovieCard movie={movie} key={movie._id} />
        ))}
      </div>
    </div>
  ) : (
    <div className="flex flex-col items-center justify-center h-screen" >
      <h1 className="text-3xl font-bold text-center" >No movies available</h1>
    </div>
  )
}

export default Movies
