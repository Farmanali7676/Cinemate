import { CalendarDays, StarIcon } from "lucide-react"
import { useEffect, useState } from "react"
import BlurCircle from "../components/BlurCircle"
import Loading from "../components/Loading"
import { apiRequest, getImageUrl } from "../lib/api"

const Releases = () => {
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")

  const fetchReleases = async () => {
    try {
      setErrorMessage("")
      const data = await apiRequest("/api/show/now-playing")
      setMovies(data.movies || [])
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReleases()
  }, [])

  if (loading) return <Loading />

  return (
    <div className="relative my-40 mb-60 px-6 md:px-16 lg:px-40 xl:px-44 overflow-hidden min-h-[80vh]">
      <BlurCircle top="120px" left="0px" />
      <BlurCircle bottom="80px" right="40px" />

      <div className="mb-8">
        <p className="text-primary text-sm font-medium">Fresh from theaters</p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-2">New Releases</h1>
      </div>

      {errorMessage && (
        <div className="max-w-xl rounded-lg border border-primary/20 bg-primary/8 p-5 text-gray-300">
          <p>{errorMessage}</p>
          <button onClick={fetchReleases} className="mt-4 bg-primary px-5 py-2 rounded-full text-sm font-medium">
            Retry
          </button>
        </div>
      )}

      {!errorMessage && movies.length === 0 && (
        <p className="text-gray-400">No new releases found.</p>
      )}

      {!errorMessage && movies.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {movies.map((movie) => (
            <div key={movie.id || movie._id} className="bg-gray-800 rounded-lg p-3 hover:-translate-y-1 transition duration-300">
              <img
                src={getImageUrl(movie.poster_path)}
                alt={movie.title}
                className="h-96 w-full rounded-md object-cover bg-gray-900"
              />

              <div className="pt-4">
                <h2 className="font-semibold truncate">{movie.title}</h2>
                <div className="mt-2 flex items-center justify-between gap-3 text-sm text-gray-400">
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    {movie.release_date || "Coming soon"}
                  </span>
                  <span className="flex items-center gap-1">
                    <StarIcon className="h-4 w-4 text-primary fill-primary" />
                    {Number(movie.vote_average || 0).toFixed(1)}
                  </span>
                </div>
                <p className="mt-3 text-sm text-gray-400 line-clamp-2">
                  {movie.genres?.slice(0, 3).map((genre) => genre.name).join(" | ") || "Movie"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Releases
