import { useEffect, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import BlurCircle from "../components/BlurCircle"
import { Heart, PlayCircleIcon, StarIcon } from "lucide-react"
import timeFormat from "../lib/timeFormat"
import DateSelect from "../components/DateSelect"
import MovieCard from "../components/MovieCard"
import Loading from "../components/Loading"
import { apiRequest, getImageUrl } from "../lib/api"
import { useAuth, useClerk } from "@clerk/react"
import toast from "react-hot-toast"

const MovieDetails = () =>{

  const navigate = useNavigate()
  const {id} = useParams()
  const [show, setShow] = useState(null)
  const [recommendations, setRecommendations] = useState([])
  const [favoriteIds, setFavoriteIds] = useState([])
  const { getToken, isSignedIn } = useAuth()
  const { openSignIn } = useClerk()
  const [searchParams, setSearchParams] = useSearchParams()

  const getShow = async ()=> {
    try {
      const [showData, showsData] = await Promise.all([
        apiRequest(`/api/show/${id}`),
        apiRequest("/api/show/all")
      ])
      setShow(showData)
      setRecommendations((showsData.shows || []).filter(movie => movie._id !== id))
    } catch (error) {
      console.error(error)
    }
  }

  const getFavorites = async () => {
    if (!isSignedIn) {
      setFavoriteIds([])
      return
    }

    try {
      const token = await getToken()
      const data = await apiRequest("/api/user/favorites", { token })
      setFavoriteIds((data.favorites || []).map(movie => movie._id))
    } catch (error) {
      console.error(error)
    }
  }

  const toggleFavorite = async () => {
    if (!isSignedIn) {
      openSignIn()
      return
    }

    try {
      const token = await getToken()
      const data = await apiRequest("/api/user/favorites", {
        method: "POST",
        token,
        body: JSON.stringify({ movieId: id }),
      })
      setFavoriteIds((data.favorites || []).map(movie => movie._id))
      toast.success(data.message)
    } catch (error) {
      toast.error(error.message)
    }
  }

  const cancelReturnedBooking = async () => {
    const payment = searchParams.get("payment")
    const bookingId = searchParams.get("bookingId")

    if (payment !== "cancelled" || !bookingId || !isSignedIn) return

    try {
      const token = await getToken()
      await apiRequest("/api/booking/cancel", {
        method: "POST",
        token,
        body: JSON.stringify({ bookingId }),
      })
      toast.error("Payment cancelled. Seats were released.")
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSearchParams({})
      if (id) getShow()
    }
  }

  useEffect(() =>{
    getShow()
  },[id])

  useEffect(() => {
    getFavorites()
  }, [isSignedIn])

  useEffect(() => {
    cancelReturnedBooking()
  }, [isSignedIn, searchParams])

  return show ? (
    <div className="px-6 md:px-16 lg:px-40 pt-30 md:pt-50">
      <div className="flex flex-col md:flex-row gap-8 max-w-6xl mx-auto" >
        <img src={getImageUrl(show.movie.poster_path)} alt="" className="max-md:mx-auto rounded-xl h-104 max-w-70 object-cover" />

        <div className="relative flex flex-col gap-3" >
          <BlurCircle top="-100px" left="-100px" />
          <p className="text-primary" >{show.movie.original_language?.toUpperCase()}</p>
          <h1 className="text-4xl font-semibold max-w-96 text-balance" >{show.movie.title}</h1>
          <div className="flex items-center gap-2 text-gray-300" >
            <StarIcon className="w-5 h-5 text-primary fill-primary"/>
            {show.movie.vote_average.toFixed(1)} User Rating
          </div>
          <p className="text-gray-400 mt-2 text-sm leading-tight max-w-xl" >{show.movie.overview}</p>

          <p>
            {timeFormat(show.movie.runtime)} - {show.movie.genres.map(genre => genre.name).join(", ")} - {show.movie.release_date.split("-")[0]}
          </p>

          <div className="flex items-center flex-wrap gap-4 mt-4" >
            <button className="flex items-center gap-2 px-7 py-3 text-sm bg-gray-800 hover:bg-gray-900 transition rounded-md font-medium cursor-pointer active:scale-95" >
              <PlayCircleIcon className="w-5 h-5" />
              Watch Trailer
            </button>
            <a href="#dateSelect" className="px-10 py-3 text-sm bg-primary hover:bg-primary-dull transition rounded-md font-medium cursor-pointer active:scale-95" >Buy Tickets</a>
            <button onClick={toggleFavorite} className="bg-gray-700 p-2.5 rounded-full transition cursor-pointer active:scale-95" >
              <Heart className={`w-5 h-5 ${favoriteIds.includes(id) ? "fill-primary text-primary" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      <p className="text-lg font-medium mt-20" >Your Favorite Cast</p>
      <div className="overflow-x-auto no-scrollbar mt-8 pb-4" >
        <div className="flex items-center gap-4 w-max px-4" >
          {show.movie.casts.slice(0,12).map((cast,index)=> (
            <div key={index} className="flex flex-col items-center text-center" >
              <img src={getImageUrl(cast.profile_path)} alt="" className="rounded-full h-20 md:h-20 aspect-square object-cover" />
              <p className="font-medium text-xs mt-3" >{cast.name}</p>
            </div>
          ))}
        </div>
      </div>

      <DateSelect dateTime={show.dateTime} id={id} />

      <p className="text-lg font-medium mt-20 mb-8" >You May Also Like</p>
      <div className="flex flex-wrap max-sm:justify-center gap-8" >
        {recommendations.slice(0,4).map((movie)=> (
          <MovieCard key={movie._id} movie={movie} />
        ))}
      </div>
      <div className="flex justify-center mt-20" >
        <button onClick={()=>{ navigate('/movies'); scrollTo(0,0)}} className="px-10 py-3 text-sm bg-primary hover:bg-primary-dull transition rounded-md font-medium cursor-pointer" >Show More</button>
      </div>
    </div>
  ) : <Loading />
}

export default MovieDetails
