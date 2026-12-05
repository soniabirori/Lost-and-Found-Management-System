import { Link } from 'react-router-dom'
import { formatDate } from '../format'
import Icon from './Icon'

export default function ItemCard({ item }) {
  return (
    <Link to={`/items/${item.id}`} className="item-card">
      <div className="item-card-img">
        {item.photoUrl
          ? <img src={item.photoUrl} alt="" loading="lazy" />
          : <div className="item-card-placeholder"><Icon name="image" size={36} /></div>}
        <span className={`type-badge ${item.type === 'Lost' ? 'lost' : 'found'}`}>{item.type}</span>
        {item.status === 'Returned' && <span className="status-badge">Returned</span>}
      </div>
      <div className="item-card-body">
        <div className="item-category">{item.category}</div>
        <h3>{item.title}</h3>
        <div className="item-meta">
          <span><Icon name="pin" size={15} />{item.location}</span>
          <span><Icon name="calendar" size={15} />{formatDate(item.eventDate)}</span>
        </div>
      </div>
    </Link>
  )
}
