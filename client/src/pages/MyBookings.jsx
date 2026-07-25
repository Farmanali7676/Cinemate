import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { useAuth, useClerk } from "@clerk/react"
import toast from "react-hot-toast"
import BlurCircle from "../components/BlurCircle"
import Loading from "../components/Loading"
import timeFormat from "../lib/timeFormat"
import { dateFormat } from "../lib/dateFormat"
import { apiRequest, getImageUrl } from "../lib/api"

const MyBookings = () => {
  const currency = import.meta.env.VITE_CURRENCY || "Rs."

  const [bookings, setBookings] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [hasLoadedBookings, setHasLoadedBookings] = useState(false)
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const { openSignIn } = useClerk()
  const [searchParams, setSearchParams] = useSearchParams()
  const payment = searchParams.get("payment")
  const sessionId = searchParams.get("session_id")

  const getFreshToken = useCallback(async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const token = await getToken({ skipCache: attempt > 0 })
      if (token) return token
      await new Promise((resolve) => setTimeout(resolve, 300))
    }

    throw new Error("Your login session is still loading. Please retry in a moment.")
  }, [getToken])

  const verifyReturnedPayment = useCallback(async (token) => {
    if (payment !== "success" || !sessionId) return

    let data

    for (let attempt = 0; attempt < 8; attempt += 1) {
      data = await apiRequest(`/api/booking/verify-payment?sessionId=${sessionId}`, { token })
      if (data.isPaid) break
      await new Promise((resolve) => setTimeout(resolve, 750))
    }

    if (!data?.isPaid) {
      throw new Error("Payment is still processing.")
    }

    toast.success("Payment confirmed.")
  }, [payment, sessionId])

  const getReturnedPaymentBookings = useCallback(async () => {
    if (payment !== "success" || !sessionId) return null

    const data = await apiRequest(`/api/booking/returned-payment-bookings?sessionId=${sessionId}`)
    toast.success("Payment confirmed.")
    setSearchParams({})
    return data.bookings || []
  }, [payment, sessionId, setSearchParams])

  const fetchMyBookingsWithRetry = useCallback(async () => {
    let lastError

    for (let attempt = 0; attempt < 10; attempt += 1) {
      try {
        const token = await getFreshToken()
        return await apiRequest("/api/booking/my-bookings", { token })
      } catch (error) {
        lastError = error
        const message = error.message.toLowerCase()
        const isAuthSettling =
          message.includes("not authorized") ||
          message.includes("authentication required") ||
          message.includes("session")

        if (!isAuthSettling) throw error
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }

    throw lastError
  }, [getFreshToken])

  const getMyBookings = useCallback(async () => {
    if (!isLoaded) return

    if (!isSignedIn) {
      setIsLoading(false)
      setHasLoadedBookings(false)
      setErrorMessage("Please sign in to view your bookings.")
      return
    }

    try {
      setIsLoading(true)
      setErrorMessage("")
      const token = await getFreshToken()

      if (payment === "success" && sessionId) {
        try {
          await verifyReturnedPayment(token)
        } catch {
          const returnedBookings = await getReturnedPaymentBookings()
          if (returnedBookings) {
            setBookings(returnedBookings)
            setHasLoadedBookings(true)
            setErrorMessage("")
            return
          }
        } finally {
          setSearchParams({})
        }
      }

      const data = await fetchMyBookingsWithRetry()
      setBookings(data.bookings || [])
      setHasLoadedBookings(true)
    } catch (error) {
      let finalError = error

      try {
        const returnedBookings = await getReturnedPaymentBookings()
        if (returnedBookings) {
          setBookings(returnedBookings)
          setHasLoadedBookings(true)
          setErrorMessage("")
          return
        }
      } catch (returnError) {
        finalError = returnError
      }

      setHasLoadedBookings(false)
      setErrorMessage(finalError.message)
      toast.error(finalError.message)
    } finally {
      setIsLoading(false)
    }
  }, [fetchMyBookingsWithRetry, getFreshToken, getReturnedPaymentBookings, isLoaded, isSignedIn, payment, sessionId, setSearchParams, verifyReturnedPayment])

  const handlePayNow = async (bookingId) => {
    try {
      const token = await getFreshToken()
      const data = await apiRequest("/api/booking/pay", {
        method: "POST",
        token,
        body: JSON.stringify({ bookingId }),
      })
      window.location.assign(data.checkoutUrl)
    } catch (error) {
      toast.error(error.message)
    }
  }

  useEffect(() => {
    getMyBookings()
  }, [getMyBookings])

  return !isLoading ? (
    <div className="relative px-6 md:px-16 lg:px-40 pt-30 md:pt-40 min-h-[80vh]">
      <BlurCircle top="100px" left="100px" />
      <div>
        <BlurCircle bottom="0px" left="600px" />
      </div>
      <h1 className="text-lg font-semibold mb-4">My Bookings</h1>

      {errorMessage && (
        <div className="max-w-xl rounded-lg border border-primary/20 bg-primary/8 p-5 text-gray-300">
          <p>{errorMessage}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={getMyBookings} className="bg-primary px-5 py-2 rounded-full text-sm font-medium">
              Retry
            </button>
            <button onClick={() => openSignIn()} className="border border-primary/50 px-5 py-2 rounded-full text-sm font-medium">
              Sign in
            </button>
          </div>
        </div>
      )}

      {!errorMessage && hasLoadedBookings && bookings.length === 0 && (
        <p className="text-gray-400">No bookings yet.</p>
      )}

      {!errorMessage && bookings.map((item) => (
        <div key={item._id} className="flex flex-col md:flex-row justify-between bg-primary/8 border border-primary/20 rounded-lg mt-4 p-2 max-w-3xl">
          <div className="flex flex-col md:flex-row">
            <img src={getImageUrl(item.show.movie.poster_path)} alt="" className="md:max-w-45 aspect-video h-auto object-cover object-bottom rounded" />
            <div className="flex flex-col p-4">
              <p className="text-lg font-semibold">{item.show.movie.title}</p>
              <p className="text-gray-400 text-sm">{timeFormat(item.show.movie.runtime)}</p>
              <p className="text-gray-400 text-sm mt-auto">{dateFormat(item.show.showDateTime)}</p>
            </div>
          </div>

          <div className="flex flex-col md:items-end md:text-right justify-between p-4">
            <div className="flex items-center gap-4">
              <p className="text-2xl font-semibold mb-3">{currency}{item.amount}</p>
              <span className={`px-3 py-1 mb-3 text-xs rounded-full ${item.isPaid ? "bg-green-500/20 text-green-300" : "bg-yellow-500/20 text-yellow-300"}`}>
                {item.isPaid ? "Paid" : item.paymentStatus}
              </span>
              {!item.isPaid && item.paymentStatus === "pending" && (
                <button onClick={() => handlePayNow(item._id)} className="bg-primary px-4 py-1.5 mb-3 text-sm rounded-full font-medium cursor-pointer">
                  Pay Now
                </button>
              )}
            </div>
            <div className="text-sm">
              <p><span className="text-gray-400">Total Tickets : </span>{item.bookedSeats.length}</p>
              <p><span className="text-gray-400">Seat Number : </span>{item.bookedSeats.join(", ")}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  ) : <Loading />
}

export default MyBookings
