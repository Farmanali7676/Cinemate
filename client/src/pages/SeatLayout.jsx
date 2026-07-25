import { useCallback, useEffect, useState } from 'react'
import {useParams} from 'react-router-dom'
import { ArrowRightIcon, ClockIcon } from 'lucide-react'
import Loading from '../components/Loading'
import isoTimeFormat from '../lib/isoTimeFormat'
import BlurCircle from '../components/BlurCircle'
import { assets } from '../assets/assets'
import toast from 'react-hot-toast'
import { apiRequest } from '../lib/api'
import { useAuth, useClerk } from '@clerk/react'

const SeatLayout = () =>{

  const groupRows = [["A","B"],["C","D"],["E","F"],["G","H"],["I","J"]]

  const {id, date} = useParams()
  const [selectedSeats, setSelectedSeats] = useState([])
  const [selectedTime, setSelectedTime] = useState(null)
  const [occupiedSeats, setOccupiedSeats] = useState({})
  const [show, setShow] = useState(null)
  const [isBooking, setIsBooking] = useState(false)

  const { getToken, isLoaded, isSignedIn } = useAuth()
  const { openSignIn } = useClerk()

  const getFreshToken = useCallback(async () => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const token = await getToken({ skipCache: attempt > 0 })
      if (token) return token
      await new Promise((resolve) => setTimeout(resolve, 300))
    }

    throw new Error("Your login session is still loading. Please try again.")
  }, [getToken])

  const getShow = useCallback(async () =>{
    try {
      const data = await apiRequest(`/api/show/${id}`)
      setShow(data)
      setSelectedTime(data.dateTime?.[date]?.[0] || null)
    } catch (error) {
      toast.error(error.message)
    }
  }, [date, id])

  const getOccupiedSeats = async (showId) => {
    try {
      const data = await apiRequest(`/api/booking/occupied-seats/${showId}`)
      setOccupiedSeats(data.occupiedSeats || {})
      setSelectedSeats([])
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleSeatClick = (seatId) =>{
    if(!selectedTime){
      return toast("Please select time first")
    }
    if(occupiedSeats[seatId]){
      return toast("Seat already booked")
    }
    if(!selectedSeats.includes(seatId)&& selectedSeats.length > 4 ){
      return toast("You can only select 5 seats")
    }
    setSelectedSeats(prev => prev.includes(seatId) ? prev.filter(seat => seat !== seatId) : [...prev, seatId])
  }

  const handleBooking = async () => {
    if (!isLoaded) {
      return toast.error("Your login session is still loading. Please try again.")
    }

    if (!isSignedIn) {
      openSignIn()
      return
    }

    if (!selectedTime) {
      return toast.error("Please select time first")
    }

    if (selectedSeats.length === 0) {
      return toast.error("Please select at least one seat")
    }

    try {
      setIsBooking(true)
      const token = await getFreshToken()
      const data = await apiRequest("/api/booking/create", {
        method: "POST",
        token,
        body: JSON.stringify({
          showId: selectedTime.showId,
          selectedSeats,
        }),
      })
      window.location.assign(data.checkoutUrl)
    } catch (error) {
      toast.error(error.message)
      if (selectedTime?.showId) getOccupiedSeats(selectedTime.showId)
    } finally {
      setIsBooking(false)
    }
  }

  const renderSeats = (row, count =9) =>(
    <div key={row} className='flex gap-2 mt-2' >
      <div className='flex flex-wrap items-center justify-center gap-2' >{Array.from({ length: count }, (_, i) =>{
        const seatId = `${row}${i+1}`;
        const isOccupied = Boolean(occupiedSeats[seatId])
        return (
          <button key={seatId} onClick={() => handleSeatClick(seatId)} disabled={isOccupied}
          className={`h-8 w-8 rounded border border-primary/60 cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-400 disabled:border-gray-600 ${selectedSeats.includes(seatId) && "bg-primary text-white"}`} >
            {seatId}
          </button>
        );
      })}
      </div>
    </div>
  )

  useEffect(()=>{
    getShow()
  },[getShow])

  useEffect(() => {
    if (selectedTime?.showId) {
      getOccupiedSeats(selectedTime.showId)
    }
  }, [selectedTime])

  return show ? (
    <div className='flex flex-col md:flex-row px-6 md:px-16 lg:px-40 py-30 md:pt-50' >
      <div className='w-60 bg-primary/10 border border-primary/20 rounded-lg py-10 h-max md:sticky md:top-30' >
        <p className='text-lg font-semibold px-6' >Available Timings</p>
        <div className='mt-5 space-y-1' >
          {show.dateTime[date]?.map((item)=>(
            <div key={item.showId} onClick={()=> setSelectedTime(item)} className={`flex items-center gap-2 px-6 py-2 w-max rounded-r-md cursor-pointer transition ${selectedTime?.showId === item.showId? "bg-primary text-white" : "hover:bg-primary/20"}`} >
              <ClockIcon className='w-4 h-4' />
              <p className='text-sm'>{isoTimeFormat(item.time) }</p>
            </div>
          ))}
        </div>
      </div>

      <div className='relative flex-1 flex flex-col items-center max-md:mt-16' >
        <BlurCircle top='-100px' left='-100px' />
        <BlurCircle bottom='0px' right='0px' />
        <h1 className='text-2xl font-semibold mb-4'>Select your seat</h1>
        <img src={assets.screenImage} alt="screen" />
        <p className='text-gray-400 text-sm mb-6' >SCREEN SIDE</p>

        <div className='flex flex-col items-center mt-10 text-xs text-gray-300' >
          <div className='grid grid-cols-2 md:grid-cols-1 gap-8 md:gap-2 mb-6' >
            {groupRows[0].map(row => renderSeats(row))}
          </div>

          <div className='grid grid-cols-2 gap-11' >
            {groupRows.slice(1).map((group, idx)=>(
              <div key={idx}>
                {group.map(row => renderSeats(row))}
              </div>
            ))}
          </div>
        </div>

        <button onClick={handleBooking} disabled={isBooking} className='flex items-center gap-1 mt-20 px-10 py-3 text-sm bg-primary hover:bg-primary-dull transition rounded-full font-medium cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed'
        >{isBooking ? "Opening checkout..." : "Proceed to Checkout"}
          <ArrowRightIcon strokeWidth={3} className='w-4 h-4'/>
        </button>
      </div>
    </div>
  ) : (
    <Loading />
  )
}

export default SeatLayout
